// @vitest-environment node
// Deleting a club that was added by mistake: its picture must never be gone while the club stays.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireArea: async () => ({ school: { id: "s1" }, role: "ADMIN", user: { id: "u1" } }) }));

const CLUB = "00000000-0000-4000-c000-000000000001";
const FILES = [`${CLUB}/large.jpg`, `${CLUB}/small.jpg`];
type Answer = { data: string | null; error: { code: string; message: string } | null };
let stored: string[];
let clubs: string[];
let check: Answer;
let canRemoveFiles: boolean;
const supabase = {
  rpc: async (name: string, { p_activity_id }: { p_activity_id: string }): Promise<Answer> => {
    if (name === "check_delete_activity") return check;
    clubs = clubs.filter((id) => id !== p_activity_id);
    return { data: null, error: null };
  },
  storage: {
    from: () => ({
      list: async (folder: string) => ({ data: stored.map((name) => ({ name: name.slice(folder.length + 1) })), error: null }),
      remove: async (names: string[]) => {
        if (!canRemoveFiles) return { data: null, error: { message: "It didn't work." } };
        stored = stored.filter((name) => !names.includes(name));
        return { data: names, error: null };
      },
    }),
  },
};
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => supabase }));

import { deleteClubAction } from "@/features/admin/club-actions";

beforeEach(() => {
  stored = [...FILES];
  clubs = [CLUB];
  check = { data: null, error: null };
  canRemoveFiles = true;
});

describe("deleting a club", () => {
  it("deletes the files of its picture too", async () => {
    expect(await deleteClubAction("nnhs", CLUB)).toEqual({ ok: true, message: "The club is deleted." });
    expect({ clubs, stored }).toEqual({ clubs: [], stored: [] });
  });
  it("leaves the picture alone when the club has to stay", async () => {
    check = { data: "This club comes from an import that isn’t finished. Skip it there instead.", error: null };
    expect(await deleteClubAction("nnhs", CLUB)).toEqual({ ok: false, message: check.data });
    check = { data: null, error: { code: "42501", message: "Only an administrator can delete a club." } };
    expect(await deleteClubAction("nnhs", CLUB)).toEqual({ ok: false, message: "Only an administrator can delete a club." });
    expect({ clubs, stored }).toEqual({ clubs: [CLUB], stored: FILES });
  });
  it("leaves the club alone when the picture can't be deleted", async () => {
    canRemoveFiles = false;
    expect(await deleteClubAction("nnhs", CLUB)).toMatchObject({ ok: false });
    expect(clubs).toEqual([CLUB]);
  });
  it("doesn't ask the database about something that is no club", async () => {
    expect(await deleteClubAction("nnhs", "drama-club")).toEqual({ ok: false, message: "This club isn’t there anymore." });
  });
});
