import { canAccessArea, roleHomePath, safeNextPath } from "@/lib/permissions/roles";

describe("portal access", () => {
  it("lets every role into the student area", () => {
    expect(canAccessArea("STUDENT", "student")).toBe(true);
    expect(canAccessArea("STAFF", "student")).toBe(true);
    expect(canAccessArea("ADMIN", "student")).toBe(true);
  });
  it("keeps students out of staff and admin areas", () => {
    expect(canAccessArea("STUDENT", "staff")).toBe(false);
    expect(canAccessArea("STUDENT", "admin")).toBe(false);
  });
  it("keeps staff out of the admin area", () => {
    expect(canAccessArea("STAFF", "staff")).toBe(true);
    expect(canAccessArea("STAFF", "admin")).toBe(false);
  });
  it("lets admins use the staff tools", () => {
    expect(canAccessArea("ADMIN", "staff")).toBe(true);
  });
  it("sends each role to its home", () => {
    expect(roleHomePath("nnhs", "STUDENT")).toBe("/s/nnhs/explore");
    expect(roleHomePath("nnhs", "STAFF")).toBe("/s/nnhs/staff/activities");
    expect(roleHomePath("nnhs", "ADMIN")).toBe("/s/nnhs/admin");
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/s/nnhs/explore", "/s/nnhs/explore"],
    ["/s/nnhs/explore?q=robot", "/s/nnhs/explore?q=robot"],
  ])("keeps relative path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null, "/a\nb"])(
    "rejects %s",
    (input) => {
      expect(safeNextPath(input)).toBeNull();
    },
  );
});
