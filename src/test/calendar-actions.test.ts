// @vitest-environment node
// Saving an event that repeats: which of the days that were taken out stay out.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireMembership: async () => ({ school: { id: "s1" }, user: { id: "u1" } }) }));

const ID = "00000000-0000-4000-c000-000000000001";
type Row = { id: string; title: string; start_date: string; weekdays: number[]; end_date: string | null; skipped_dates: string[] };
let row: Row | null;
const supabase = {
  from: () => ({
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row && { ...row }, error: null }) }) }) }),
    update: (values: Partial<Row>) => ({
      eq: () => ({
        eq: () => ({
          select: async () => {
            row &&= { ...row, ...values };
            return { data: row ? [{ id: row.id }] : [], error: null };
          },
        }),
      }),
    }),
  }),
};
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => supabase }));

import { saveEventAction } from "@/features/calendar/actions";

const TAKEN_OUT = ["2027-01-20", "2027-01-22"];
beforeEach(() => {
  row = { id: ID, title: "Work", start_date: "2027-01-04", weekdays: [1, 3, 5], end_date: null, skipped_dates: TAKEN_OUT };
});

/** `skipped`: the days that the form still knows. */
function send(over: Record<string, string | string[]> = {}) {
  const answers = { title: "Work", kind: "WORK", date: "2027-01-04", start_time: "17:00", end_time: "19:00", repeats: "yes", weekdays: ["1", "3", "5"], until: "", location: "", ...over };
  const data = new FormData();
  for (const [name, value] of Object.entries(answers)) for (const one of [value].flat()) data.append(name, one);
  return saveEventAction("nnhs", ID, data);
}

describe("days that were taken out of an event", () => {
  it("stay out, also one that was taken out on another device in the meantime", async () => {
    expect(await send({ title: "Café", skipped: TAKEN_OUT.slice(0, 1) })).toEqual({
      ok: true, id: ID, days: { date: "2027-01-04", weekdays: [1, 3, 5], until: null, skipped: TAKEN_OUT },
    });
    expect(row).toMatchObject({ title: "Café", skipped_dates: TAKEN_OUT });
  });
  it("stay out after a moment of “No, just once”", async () => {
    await send({ repeats: "no" });
    expect(row).toMatchObject({ weekdays: [], skipped_dates: [] });
    await send({ skipped: TAKEN_OUT });
    expect(row).toMatchObject({ weekdays: [1, 3, 5], skipped_dates: TAKEN_OUT });
  });
  it("are forgotten once the window was closed as “just once”", async () => {
    await send({ repeats: "no" });
    await send({ date: "2027-01-20" });
    expect(row).toMatchObject({ start_date: "2027-01-20", weekdays: [1, 3, 5], skipped_dates: [] });
  });
  it("come back when someone picks one as the first day, and only that one", async () => {
    for (const title of ["Work", "Café"]) {
      await send({ title, date: "2027-01-20", skipped: ["2027-01-22"] });
      expect(row).toMatchObject({ title, start_date: "2027-01-20", skipped_dates: ["2027-01-22"] });
    }
  });
  it("can be the first day itself, which stays out as long as nobody picks it again", async () => {
    row!.skipped_dates = ["2027-01-04"];
    await send({ title: "Café", skipped: ["2027-01-04"] });
    expect(row).toMatchObject({ title: "Café", skipped_dates: ["2027-01-04"] });
  });
  it("can't be all of its days, because nobody could find it anymore", async () => {
    const before = { ...row! };
    const lastDay = { date: "2027-01-20", weekdays: ["5"], skipped: TAKEN_OUT };
    expect(await send({ ...lastDay, until: "2027-01-28" })).toEqual({ ok: false, errors: { until: "You took out every day until then." } });
    expect(row).toEqual(before);
    expect(await send({ ...lastDay, until: "2027-01-29" })).toMatchObject({ ok: true });
  });
});

it("says so when the event was deleted in another tab", async () => {
  row = null;
  for (const repeats of ["yes", "no"]) expect(await send({ repeats })).toEqual({ ok: false, message: "That event isn’t on your calendar anymore. Refresh the page and try again." });
});
