import { availableActions, isStatusAction } from "@/lib/activities/lifecycle";
import { ADMIN_FILTERS, findAdminFilter } from "@/features/admin/activity-filters";
import { adminTodos } from "@/features/admin/todo";
import type { ProfileStatus } from "@/lib/activities/catalog";

describe("status actions offered", () => {
  it("lets staff submit their draft when the school requires review", () => {
    expect(availableActions({ status: "DRAFT", isAdmin: false, requireReview: true })).toEqual(["submit"]);
    expect(availableActions({ status: "NEEDS_REVISION", isAdmin: false, requireReview: true })).toEqual(["submit"]);
  });
  it("lets staff publish directly when the school does not require review", () => {
    expect(availableActions({ status: "DRAFT", isAdmin: false, requireReview: false })).toEqual(["publish"]);
    expect(availableActions({ status: "SUBMITTED", isAdmin: false, requireReview: false })).toEqual(["publish"]);
  });
  it("lets staff publish an approved profile", () => {
    expect(availableActions({ status: "APPROVED", isAdmin: false, requireReview: true })).toEqual(["publish"]);
  });
  it("offers staff nothing while waiting for review or once published", () => {
    expect(availableActions({ status: "SUBMITTED", isAdmin: false, requireReview: true })).toEqual([]);
    expect(availableActions({ status: "PUBLISHED", isAdmin: false, requireReview: true })).toEqual([]);
  });
  it("gives admins review actions", () => {
    expect(availableActions({ status: "SUBMITTED", isAdmin: true, requireReview: true })).toEqual(["publish", "approve", "return", "deactivate"]);
    expect(availableActions({ status: "PUBLISHED", isAdmin: true, requireReview: true })).toEqual(["unpublish", "deactivate"]);
    expect(availableActions({ status: "INACTIVE", isAdmin: true, requireReview: true })).toEqual(["reactivate"]);
  });
  it("accepts only known action names from the browser", () => {
    expect(isStatusAction("publish")).toBe(true);
    expect(isStatusAction("toString")).toBe(false);
    expect(isStatusAction("__proto__")).toBe(false);
    expect(isStatusAction(42)).toBe(false);
  });
});

const teacher = (email: string) => ({ name: email, email });
const waiting = (email: string) => ({ email, invitedAt: null });
type Club = Parameters<(typeof ADMIN_FILTERS)[number]["matches"]>[0];
const club = (status: ProfileStatus, over: Partial<Club> = {}): Club => ({ status, maintainers: [], waitingEditors: [], unchecked: null, ...over });

const clubs = [
  club("SETUP"),
  club("STAFF_ASSIGNED", { maintainers: [teacher("a@school.test")] }),
  club("SUBMITTED", { maintainers: [teacher("b@school.test")] }),
  // These teachers get access at their first sign-in. One of them has two clubs.
  club("PUBLISHED", { waitingEditors: [waiting("c@school.test"), waiting("d@school.test")], unchecked: "LAST_YEAR" }),
  club("PUBLISHED", { waitingEditors: [waiting("c@school.test")] }),
  club("DRAFT", { maintainers: [teacher("a@school.test")], unchecked: "DOCUMENT" }),
  club("INACTIVE", { unchecked: "LAST_YEAR" }),
];

describe("admin filters", () => {
  const count = (key: string) => clubs.filter(findAdminFilter(key).matches).length;

  it("groups every not-started status together", () => {
    expect(count("not-started")).toBe(2);
  });
  it("finds clubs without a teacher, but not the hidden ones", () => {
    expect(count("unassigned")).toBe(1);
  });
  it("only asks about pages that students can see", () => {
    expect(count("unchecked")).toBe(1);
  });
  it("splits all clubs into published and not published", () => {
    expect(count("published") + count("not-published")).toBe(clubs.length);
    expect(count("published")).toBe(2);
  });
  it("falls back to all for unknown filters", () => {
    expect(findAdminFilter("nope").key).toBe("all");
    expect(count("all")).toBe(clubs.length);
  });
  it("has unique keys", () => {
    expect(new Set(ADMIN_FILTERS.map((f) => f.key)).size).toBe(ADMIN_FILTERS.length);
  });
});

describe("the administrators' to-do list", () => {
  const nothing = { schoolSlug: "north", clubs: [], year: { label: "2026-2027", endDate: "2027-05-28" }, today: "2027-05-28", unfinishedImport: null, hasSchoolHours: true };
  const rows = (over: Partial<Parameters<typeof adminTodos>[0]>) => adminTodos({ ...nothing, ...over }).map((t) => [t.count, t.text, t.action, t.href]);

  it("is empty when everything is fine", () => {
    expect(rows({})).toEqual([]);
    expect(rows({ clubs: [club("PUBLISHED", { maintainers: [teacher("a@school.test")] })] })).toEqual([]);
  });
  it("counts what the lists behind it show, and every waiting teacher once", () => {
    expect(rows({ clubs })).toEqual([
      [1, "club waiting for review", "Review", "/s/north/admin/activities?show=review"],
      [1, "club without a teacher", "Assign", "/s/north/admin/activities?show=unassigned"],
      [2, "teachers not signed in yet", "Invite", "/s/north/admin/people?show=waiting"],
      [1, "club not checked this year", "Remind", "/s/north/admin/activities?show=unchecked"],
    ]);
  });
  it("asks for the next school year on the day after the last day of school", () => {
    expect(rows({ today: "2027-05-29" })).toEqual([[null, "The school year 2026-2027 is over", "Start the next one", "/s/north/admin/school-year"]]);
  });
  it("starts with what a new school needs", () => {
    expect(rows({ year: null, hasSchoolHours: false }).map((row) => row[3])).toEqual(["/s/north/admin/school-year", "/s/north/admin/school-hours"]);
  });
  it("leads back to an import that isn't finished", () => {
    expect(rows({ unfinishedImport: { id: "7", fileName: "clubs.pdf" } })).toEqual([[null, "“clubs.pdf” isn’t fully imported yet", "Continue", "/s/north/admin/import/7"]]);
  });
});
