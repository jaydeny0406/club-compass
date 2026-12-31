// @vitest-environment node
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ publicEnv: { supabaseUrl: "http://supabase.test", supabasePublishableKey: "key" } }));
const cookies = { getAll: vi.fn(), set: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => cookies }));

import { GET } from "@/app/pictures/[activityId]/[file]/route";
import { proxy } from "@/proxy";

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** A student who was here an hour ago: the short-lived part of the sign-in has run out. */
function signedInAnHourAgo() {
  const expires = Math.floor(Date.now() / 1000) - 60;
  const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: "u1", exp: expires })}.${part({})}`;
  const session = { access_token: token, refresh_token: "refresh", token_type: "bearer", expires_in: 3600, expires_at: expires, user: { id: "u1" } };
  return { name: "sb-supabase-auth-token", value: `base64-${part(session)}` };
}
function openCalendar() {
  const { name, value } = signedInAnHourAgo();
  return proxy(new NextRequest("http://localhost:3000/s/nnhs/calendar", { headers: { cookie: `${name}=${value}` } }));
}
/** The page was still open, and scrolling down brings the next picture. */
function openPicture() {
  cookies.getAll.mockReturnValue([signedInAnHourAgo()]);
  const params = { activityId: "00000000-0000-4000-c000-000000000001", file: "aaaaaaaa-0000-4000-8000-000000000001-small.jpg" };
  return GET(new NextRequest(`http://localhost:3000/pictures/${params.activityId}/${params.file}`), { params: Promise.resolve(params) });
}
const answer = (status: number, code: string) => vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ code, message: code }, { status }));

describe("coming back after an hour", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    cookies.set.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it("doesn't sign anyone out only because too many people sign in at the same moment", async () => {
    const network = answer(429, "over_request_rate_limit");
    const response = await openCalendar();
    expect(network).toHaveBeenCalled();
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("leads to the sign-in page when the sign-in really isn't valid anymore", async () => {
    const network = answer(400, "refresh_token_not_found");
    const response = await openCalendar();
    expect(network).toHaveBeenCalled();
    expect(response.headers.get("location")).toContain("/login?next=");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("doesn't sign anyone out either when a picture comes first", async () => {
    const network = answer(429, "over_request_rate_limit");
    expect((await openPicture()).status).toBe(404);
    expect(network).toHaveBeenCalled();
    expect(cookies.set).not.toHaveBeenCalled();

    answer(400, "refresh_token_not_found");
    expect((await openPicture()).status).toBe(404);
    expect(cookies.set).toHaveBeenCalled();
  });
});
