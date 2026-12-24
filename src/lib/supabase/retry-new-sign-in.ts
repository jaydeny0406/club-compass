/** Pauses before asking again, in milliseconds. About 3 seconds in total. */
const PAUSES = [100, 400, 1000, 1500];

/**
 * Asks again when the database API says that a sign-in comes "from the future".
 *
 * PostgREST sometimes judges a brand-new sign-in (or its hourly renewal) by a clock that is behind:
 * it refuses one request and accepts the next. Without this, the page says "Something went wrong".
 * The refusal comes before the request touches any data, so sending it again is safe.
 * https://supabase.com/kb/troubleshooting/postgrest-error-pgrst303-jwt-issued-at-future-dc3630
 */
export function retryNewSignIn(baseFetch: typeof fetch = (...args) => fetch(...args), pauses: readonly number[] = PAUSES): typeof fetch {
  return async (input, init) => {
    let response = await baseFetch(input, init);
    for (const pause of pauses) {
      if (!(await refusedAsTooNew(response))) break;
      await new Promise((resolve) => setTimeout(resolve, pause));
      // While it renders a page, Next.js gives the first answer again to an identical request. A
      // signal turns that off.
      response = await baseFetch(input, { ...init, signal: init?.signal ?? new AbortController().signal });
    }
    return response;
  };
}

async function refusedAsTooNew(response: Response) {
  if (response.status !== 401) return false;
  const reason = `${response.headers.get("www-authenticate")} ${await response.clone().text()}`;
  return reason.includes("JWT issued at future");
}
