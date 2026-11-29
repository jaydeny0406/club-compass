// Local test accounts (local development only). Shared by the seed script and e2e tests.
// Password: LOCAL_TEST_PASSWORD, or this local-only default. Never used in production.

export const PASSWORD = process.env.LOCAL_TEST_PASSWORD ?? "compass-local-only-2026";
export const NNHS = "00000000-0000-4000-a000-000000000001";
export const RIVERBEND = "00000000-0000-4000-a000-000000000002";

export const TEST_USERS = [
  { email: "student1@stu.naperville203.org", name: "Sam Student", school: NNHS, role: "STUDENT" },
  { email: "student2@stu.naperville203.org", name: "Riley Student", school: NNHS, role: "STUDENT" },
  { email: "sponsor@naperville203.org", name: "Ms. Patel", school: NNHS, role: "STAFF",
    activities: [["science-olympiad", "Head sponsor"], ["science-bowl", "Coach"]] },
  { email: "coach@naperville203.org", name: "Coach Johnson", school: NNHS, role: "STAFF",
    activities: [["boys-track-and-field", "Head coach"]] },
  { email: "teacher@naperville203.org", name: "Mr. Lee", school: NNHS, role: "STAFF" },
  { email: "admin@naperville203.org", name: "NNHS Activities Office", school: NNHS, role: "ADMIN" },
  { email: "student@stu.riverbend-hs.test", name: "Riverbend Student", school: RIVERBEND, role: "STUDENT" },
  { email: "coach@riverbend-hs.test", name: "Riverbend Coach", school: RIVERBEND, role: "STAFF",
    activities: [["robotics", "Mentor"]] },
  { email: "admin@riverbend-hs.test", name: "Riverbend Admin", school: RIVERBEND, role: "ADMIN" },
];

