// @vitest-environment node
// What happens to the files of a club's picture, also when something doesn't work.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireArea: async () => ({ school: { id: "s1" }, role: "STAFF", user: { id: "u1" } }) }));
vi.mock("@/features/activities/queries", () => ({ canEditActivity: async () => true }));
vi.mock("@/lib/pictures/jpeg", () => ({ readJpeg: (bytes: Uint8Array) => ({ bytes, width: bytes[0]! * 10, height: (bytes[0]! * 90) / 16 }) }));

const CLUB = "00000000-0000-4000-c000-000000000001";
const OLD = "aaaaaaaa-0000-4000-8000-000000000001";
/** What the storage holds, and which picture the club has. */
let stored: string[];
let current: string | null;
const problem = { message: "It didn't work." };
const works = { read: true, upsert: true, remove: true };
const bucket = {
  upload: async (name: string) => (stored.push(name), { data: {}, error: null }),
  list: async (folder: string) => ({ data: stored.map((name) => ({ name: name.slice(folder.length + 1) })), error: null }),
  remove: async (names: string[]) => {
    if (!works.remove) return { data: null, error: problem };
    stored = stored.filter((name) => !names.includes(name));
    return { data: names, error: null };
  },
};
const table = {
  select: () => ({ eq: () => ({ maybeSingle: async () => (works.read ? { data: current && { file_key: current }, error: null } : { data: null, error: problem }) }) }),
  upsert: async (row: { file_key: string }) => {
    if (works.upsert) current = row.file_key;
    return { error: works.upsert ? null : problem };
  },
};
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ storage: { from: () => bucket }, from: () => table }) }));

import { savePictureAction } from "@/features/pictures/actions";

/** The first byte stands for the size: 160 is 1600 × 900, and 64 is 640 × 360. */
function send() {
  const answers = new FormData();
  answers.set("allowed", "yes");
  answers.set("large", new Blob([new Uint8Array([160])]));
  answers.set("small", new Blob([new Uint8Array([64])]));
  return savePictureAction("nnhs", CLUB, answers);
}
const filesOf = (key: string) => [`${CLUB}/${key}-large.jpg`, `${CLUB}/${key}-small.jpg`];

beforeEach(() => {
  Object.assign(works, { read: true, upsert: true, remove: true });
  stored = filesOf(OLD);
  current = OLD;
});

describe("changing a club's picture", () => {
  it("deletes the files of the old one", async () => {
    expect(await send()).toEqual({ ok: true, oldIsLeft: false });
    expect(current).not.toBe(OLD);
    expect(stored).toEqual(filesOf(current!));
  });
  it("says when they couldn't be deleted", async () => {
    works.remove = false;
    expect(await send()).toEqual({ ok: true, oldIsLeft: true });
    expect(stored).toEqual([...filesOf(OLD), ...filesOf(current!)]);
  });
  it("leaves the old one alone when the new one can't be saved", async () => {
    works.upsert = false;
    expect(await send()).toMatchObject({ ok: false });
    expect(current).toBe(OLD);
    expect(stored).toEqual(filesOf(OLD));
  });
  it("changes nothing while it isn't known which one the club has", async () => {
    works.read = false;
    expect(await send()).toEqual({ ok: false, message: "The picture couldn't be saved. Please try again." });
    expect(current).toBe(OLD);
    expect(stored).toEqual(filesOf(OLD));
  });
  it("is easy when there was none", async () => {
    stored = [];
    current = null;
    expect(await send()).toEqual({ ok: true, oldIsLeft: false });
    expect(stored).toEqual(filesOf(current!));
  });
});
