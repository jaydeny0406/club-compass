// @vitest-environment node
import { NextRequest } from "next/server";

vi.mock("@/lib/env", () => ({ publicEnv: { supabaseUrl: "http://supabase.test", supabasePublishableKey: "key" } }));

import { proxy } from "@/proxy";

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
/** A student who was here an hour ago: the short-lived part of the sign-in has run out. */
function signedInAnHourAgo() {
  const expires = Math.floor(Date.now() / 1000) - 60;
  const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: "u1", exp: expires })}.${part({})}`;
  const session = { access_token: token, refresh_token: "refresh", token_type: "bearer", expires_in: 3600, expires_at: expires, user: { id: "u1" } };
  return `sb-supabase-auth-token=base64-${part(session)}`;
}
const openCalendar = () => proxy(new NextRequest("http://localhost:3000/s/nnhs/calendar", { headers: { cookie: signedInAnHourAgo() } }));
const answer = (status: number, code: string) => vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ code, message: code }, { status }));

describe("coming back after an hour", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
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
});
