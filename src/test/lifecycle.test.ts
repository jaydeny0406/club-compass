import { availableActions, isStatusAction } from "@/lib/activities/lifecycle";
import { ADMIN_FILTERS, findAdminFilter } from "@/features/admin/activity-filters";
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

describe("admin filters", () => {
  const rows: { status: ProfileStatus; maintainers: string[]; waitingEditors: string[] }[] = [
    { status: "SETUP", maintainers: [], waitingEditors: [] },
    { status: "STAFF_ASSIGNED", maintainers: ["A"], waitingEditors: [] },
    { status: "SUBMITTED", maintainers: ["B"], waitingEditors: [] },
    // This teacher gets access at their first sign-in.
    { status: "PUBLISHED", maintainers: [], waitingEditors: ["c@school.test"] },
  ];
  const count = (key: string) => rows.filter(findAdminFilter(key).matches).length;

  it("groups every not-started status together", () => {
    expect(count("not-started")).toBe(2);
  });
  it("finds activities with no staff assigned", () => {
    expect(count("unassigned")).toBe(1);
  });
  it("falls back to all for unknown filters", () => {
    expect(findAdminFilter("nope").key).toBe("all");
    expect(count("all")).toBe(4);
  });
  it("has unique keys", () => {
    expect(new Set(ADMIN_FILTERS.map((f) => f.key)).size).toBe(ADMIN_FILTERS.length);
  });
});
