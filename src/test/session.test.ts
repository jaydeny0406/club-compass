// @vitest-environment node
import { NextRequest } from "next/server";
import { AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ publicEnv: { supabaseUrl: "http://supabase.test", supabasePublishableKey: "key" } }));
const auth = { getUser: vi.fn(), getClaims: vi.fn() };
vi.mock("@supabase/ssr", () => ({ createServerClient: () => ({ auth }) }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth }) }));

import { getCurrentUser } from "@/lib/auth/session";
import { proxy } from "@/proxy";

const unreachable = new AuthRetryableFetchError("fetch failed", 0);

describe("who is signed in", () => {
  it("is the person Supabase answers with", async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    await expect(getCurrentUser()).resolves.toEqual({ id: "u1" });
  });
  it("is nobody without a session", async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: new AuthSessionMissingError() });
    await expect(getCurrentUser()).resolves.toBeNull();
  });
  it("is an error, and not “nobody”, when Supabase can't be reached", async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: unreachable });
    await expect(getCurrentUser()).rejects.toThrow("Can't reach Supabase");
  });
});

describe("opening a page of a school", () => {
  const open = async (path: string) => (await proxy(new NextRequest(`http://localhost:3000${path}`))).headers.get("location");

  it("goes to the sign-in page when signed out, and back afterwards", async () => {
    auth.getClaims.mockResolvedValue({ data: null, error: null });
    await expect(open("/s/nnhs/calendar?week=2027-01-17")).resolves.toBe("http://localhost:3000/login?next=%2Fs%2Fnnhs%2Fcalendar%3Fweek%3D2027-01-17");
    await expect(open("/login")).resolves.toBeNull();
  });
  it("opens the page when signed in", async () => {
    auth.getClaims.mockResolvedValue({ data: { claims: { sub: "u1" } }, error: null });
    await expect(open("/s/nnhs/calendar")).resolves.toBeNull();
  });
  it("doesn't send anyone to the sign-in page only because Supabase can't be reached", async () => {
    auth.getClaims.mockResolvedValue({ data: null, error: unreachable });
    await expect(open("/s/nnhs/calendar")).resolves.toBeNull();
  });
});
