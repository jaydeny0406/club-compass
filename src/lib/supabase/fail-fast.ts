/** Connection failures in a row before we stop waiting (about 1.5 seconds of retries). */
const MAX_CONNECTION_FAILURES = 4;

/**
 * Stops pages from hanging when Supabase can't be reached at all.
 *
 * With an expired session, supabase-js retries the token refresh for about 25 seconds before giving
 * up, and the proxy and the page each wait for it. `orElse` returns the fallback as soon as several
 * connections have failed. Slow responses are never cut off: only failed connections count.
 *
 * After giving up, no more requests are sent. A late retry could otherwise use up the refresh token
 * after the response (and its cookies) had already gone out, which would sign the user out.
 */
export function createFailFast(maxFailures = MAX_CONNECTION_FAILURES, baseFetch: typeof fetch = (...args) => fetch(...args)) {
  let failures = 0;
  let gaveUp = false;
  let giveUp!: () => void;
  const unreachable = new Promise<void>((resolve) => (giveUp = resolve));

  const failFastFetch: typeof fetch = async (input, init) => {
    if (gaveUp) throw new TypeError("Supabase is unreachable.");
    try {
      const response = await baseFetch(input, init);
      failures = 0;
      return response;
    } catch (error) {
      if (++failures >= maxFailures) {
        gaveUp = true;
        giveUp();
      }
      throw error;
    }
  };

  return {
    fetch: failFastFetch,
    orElse: <T, F>(work: Promise<T>, fallback: F): Promise<T | F> => Promise.race([work, unreachable.then(() => fallback)]),
  };
}
