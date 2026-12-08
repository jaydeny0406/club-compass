import { createFailFast } from "@/lib/supabase/fail-fast";

const down = () => vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
const never = () => new Promise<string>(() => {});

describe("failing fast when Supabase is unreachable", () => {
  it("returns the fallback after several failed connections and then stops sending requests", async () => {
    const network = down();
    const failFast = createFailFast(3, network);
    for (let i = 0; i < 3; i++) await expect(failFast.fetch("http://db")).rejects.toThrow("fetch failed");
    await expect(failFast.orElse(never(), null)).resolves.toBeNull();

    // A late retry must not reach the server: it could use up the refresh token.
    await expect(failFast.fetch("http://db")).rejects.toThrow("unreachable");
    expect(network).toHaveBeenCalledTimes(3);
  });

  it("keeps waiting through a brief failure and returns the real answer", async () => {
    const network = down();
    const failFast = createFailFast(2, network);
    await expect(failFast.fetch("http://db")).rejects.toThrow();
    network.mockResolvedValueOnce(new Response("ok"));
    await failFast.fetch("http://db");
    await expect(failFast.fetch("http://db")).rejects.toThrow("fetch failed");

    const slow = new Promise<string>((resolve) => setTimeout(() => resolve("user"), 50));
    await expect(failFast.orElse(slow, null)).resolves.toBe("user");
  });
});
