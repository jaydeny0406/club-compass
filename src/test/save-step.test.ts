// @vitest-environment node
// Two people have the same step of a club's form open: what one of them saves must never undo what the other one wrote.
import { toFormValues } from "@/lib/activities/records";
import { fullClub } from "./club-record";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireArea: async () => ({ school: { id: "s1" }, role: "STAFF", user: { id: "u1" } }) }));

let club: ReturnType<typeof fullClub>;
vi.mock("@/features/activities/queries", () => ({
  loadEditableRecord: async () => club,
  loadTaxonomy: async () => ({ activityTypes: [{ id: "t1" }], categories: [{ id: "c1" }, { id: "c2" }] }),
}));

const rpc = vi.fn();
const written: [table: string, row: object][] = [];
const supabase = {
  rpc: async (...args: unknown[]) => {
    rpc(...args);
    return { error: null };
  },
  from: (table: string) => ({
    update: (row: object) => ({
      eq: () => ({
        select: async () => {
          written.push([table, row]);
          if (table === "activity_profiles") Object.assign(club.profile, row);
          return { data: [{ id: "1" }], error: null };
        },
      }),
    }),
  }),
};
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => supabase }));

import { saveActivityStepAction } from "@/features/activities/actions";

beforeEach(() => {
  club = fullClub();
  written.length = 0;
  rpc.mockReset();
});

describe("saving a step", () => {
  it("leaves the answers alone that someone else changed meanwhile", async () => {
    const teacher = toFormValues(club);
    const administrator = toFormValues(club);
    expect(await saveActivityStepAction("nnhs", "a1", 2, { ...administrator, summary: "Corrected." }, ["summary"])).toMatchObject({ ok: true });
    expect(await saveActivityStepAction("nnhs", "a1", 2, { ...teacher, typical_session: "We build." }, ["typical_session"])).toMatchObject({ ok: true });
    expect(club.profile).toMatchObject({ summary: "Corrected.", typical_session: "We build." });
    expect(written).toEqual([
      ["activity_profiles", { summary: "Corrected." }],
      ["activity_profiles", { typical_session: "We build." }],
    ]);
  });
  it("still checks all of them", async () => {
    const answers = { ...toFormValues(club), team_format: "TRIO", typical_session: "We build." };
    expect(await saveActivityStepAction("nnhs", "a1", 2, answers, ["typical_session"])).toMatchObject({ ok: false, errors: { team_format: expect.any(String) } });
    expect(written).toEqual([]);
  });
  it("only touches the categories when they changed", async () => {
    const answers = toFormValues(club);
    await saveActivityStepAction("nnhs", "a1", 1, { ...answers, name: "SciOly" }, ["name"]);
    expect(written).toEqual([["activities", { name: "SciOly" }]]);
    expect(rpc).not.toHaveBeenCalled();
    await saveActivityStepAction("nnhs", "a1", 1, { ...answers, additional_category_ids: ["c1"] }, ["additional_category_ids"]);
    expect(rpc).toHaveBeenCalledWith("set_activity_categories", { p_activity_id: "a1", p_primary_category_id: "c2", p_additional_category_ids: ["c1"] });
    expect(written).toHaveLength(1);
  });
  it("turns a page that nobody has started into a draft", async () => {
    club.profile.status = "INVITED";
    await saveActivityStepAction("nnhs", "a1", 2, { ...toFormValues(club), service_hours: "YES" }, ["service_hours"]);
    expect(written).toEqual([["activity_profiles", { service_hours: "YES", status: "DRAFT" }]]);
  });
});
