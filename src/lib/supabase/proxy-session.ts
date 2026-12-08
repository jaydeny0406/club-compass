import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import { createFailFast } from "./fail-fast";

/**
 * Refreshes the Supabase session cookie and returns the response to send plus whether a user is
 * signed in. Used by src/proxy.ts for optimistic redirects only; real checks happen server-side
 * and in RLS.
 */
export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const failFast = createFailFast();

  const supabase = createServerClient<Database>(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
    global: { fetch: failFast.fetch },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  const result = await failFast.orElse(supabase.auth.getClaims(), null);
  return { response, signedIn: Boolean(result?.data?.claims?.sub) };
}
