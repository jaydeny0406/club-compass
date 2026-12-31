import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import { retryNewSignIn } from "./retry-new-sign-in";

/**
 * How long a page waits for one answer from the database. The database itself gives up after 8 seconds,
 * so a later answer never comes, and the visitor should see "Something went wrong" and "Try again".
 */
const LONGEST_WAIT_MS = 15_000;

/** Supabase client bound to the signed-in user's cookies. All queries run under RLS. */
export async function createSupabaseServerClient(options: { fetch?: typeof fetch } = {}) {
  const cookieStore = await cookies();
  return createServerClient<Database>(publicEnv.supabaseUrl, publicEnv.supabasePublishableKey, {
    db: { timeout: LONGEST_WAIT_MS },
    global: { fetch: retryNewSignIn(options.fetch) },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy refreshes them.
        }
      },
    },
  });
}

export type ServerSupabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
