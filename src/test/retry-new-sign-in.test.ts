import { retryNewSignIn } from "@/lib/supabase/retry-new-sign-in";

const refused = (message: string) => Response.json({ code: "PGRST303", message }, { status: 401 });
const tooNew = () => refused("JWT issued at future");
const answers = (...list: Response[]) => {
  const network = vi.fn<typeof fetch>();
  for (const answer of list) network.mockResolvedValueOnce(answer);
  return network;
};

describe("a sign-in the database API refuses as too new", () => {
  it("is tried again, and the page gets the real answer", async () => {
    const network = answers(tooNew(), tooNew(), Response.json(["clubs"]));
    const response = await retryNewSignIn(network, [0, 0, 0])("http://db/activities", { method: "POST", body: "{}" });
    await expect(response.json()).resolves.toEqual(["clubs"]);
    expect(network).toHaveBeenCalledTimes(3);
    expect(network).toHaveBeenLastCalledWith("http://db/activities", expect.objectContaining({ method: "POST", body: "{}" }));
  });

  it("asks for a fresh answer, because Next.js would repeat the first one", async () => {
    const network = answers(tooNew(), Response.json([]));
    await retryNewSignIn(network, [0])("http://db/activities");
    expect(network.mock.calls[0]![1]?.signal).toBeUndefined();
    expect(network.mock.calls[1]![1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("is passed on when it keeps being refused", async () => {
    const network = answers(tooNew(), tooNew());
    const response = await retryNewSignIn(network, [0])("http://db/activities");
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ message: "JWT issued at future" });
    expect(network).toHaveBeenCalledTimes(2);
  });

  it("leaves every other answer alone", async () => {
    for (const answer of [Response.json([]), refused("JWT expired"), new Response("no", { status: 500 })]) {
      const network = answers(answer);
      await expect(retryNewSignIn(network, [0])("http://db/activities")).resolves.toBe(answer);
      expect(network).toHaveBeenCalledTimes(1);
      expect(answer.bodyUsed).toBe(false);
    }
  });
});
