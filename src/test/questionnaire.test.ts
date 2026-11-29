import { computeCompleteness } from "@/lib/activities/completeness";
import { ALL_FIELDS, STEPS, getStep } from "@/lib/activities/questionnaire";
import { toFormValues, type ActivityRecord } from "@/lib/activities/records";
import { parseStep, splitForDatabase } from "@/lib/validation/activity";
import { describeDatabaseError } from "@/lib/activities/errors";
import { formatFee, formatGrades, formatSeasons, formatWeeklyHours } from "@/lib/activities/format";

const TYPE_ID = "11111111-1111-4111-8111-111111111111";
const CAT_A = "22222222-2222-4222-8222-222222222222";
const CAT_B = "33333333-3333-4333-8333-333333333333";
const dynamic = { activityTypeIds: [TYPE_ID], categoryIds: [CAT_A, CAT_B] };
const step = (n: number) => getStep(n)!;

describe("questionnaire definition", () => {
  it("has nine steps in order", () => {
    expect(STEPS.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it("uses unique field names", () => {
    const names = ALL_FIELDS.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it("requires the same fields the database checks before publishing", () => {
    // Keep in sync with private.profile_missing_fields() in the activity_profiles migration.
    const required = ALL_FIELDS.filter((f) => f.required && f.target !== "activity").map((f) => f.missingKey ?? f.name).sort();
    expect(required).toEqual(
      [
        "primary_category", "summary", "description", "what_students_do", "nature", "join_type", "join_after_start",
        "experience_level", "join_steps", "weekly_hours_typical", "seasons", "sponsor_names",
        "contact_email", "has_fees",
      ].sort(),
    );
  });
});

describe("draft validation", () => {
  it("accepts an empty step so partial work always saves", () => {
    const result = parseStep(step(2), {}, dynamic);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.summary).toBeNull();
  });

  it("trims text and turns blanks into empty answers", () => {
    const result = parseStep(step(2), { summary: "  Fun club  ", description: "   " }, dynamic);
    expect(result.ok && result.data.summary).toBe("Fun club");
    expect(result.ok && result.data.description).toBeNull();
  });

  it("rejects a summary over 200 characters", () => {
    const result = parseStep(step(2), { summary: "x".repeat(201) }, dynamic);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.summary).toMatch(/200/);
  });

  it("rejects unknown choices", () => {
    const result = parseStep(step(2), { nature: "SPOOKY" }, dynamic);
    expect(result.ok).toBe(false);
  });

  it("validates emails and links on the contact step", () => {
    const bad = parseStep(step(7), { contact_email: "not-an-email", website_url: "example.com", social_links: "https://ok.example\nnope" }, dynamic);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(["contact_email", "social_links", "website_url"]);

    const good = parseStep(step(7), { contact_email: "Coach@School.org", social_links: "https://a.example\n\nhttps://b.example" }, dynamic);
    expect(good.ok && good.data.contact_email).toBe("coach@school.org");
    expect(good.ok && good.data.social_links).toEqual(["https://a.example", "https://b.example"]);
  });

  it("checks weekly hours are in order", () => {
    const result = parseStep(step(4), { weekly_hours_min: "5", weekly_hours_typical: "3" }, dynamic);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.weekly_hours_min).toMatch(/typical/);
    const ok = parseStep(step(4), { weekly_hours_min: "1", weekly_hours_typical: "2.5", weekly_hours_max: "6" }, dynamic);
    expect(ok.ok && ok.data.weekly_hours_typical).toBe(2.5);
  });

  it("rejects fractional whole-number answers and out-of-range values", () => {
    expect(parseStep(step(3), { max_participants: "2.5" }, dynamic).ok).toBe(false);
    expect(parseStep(step(4), { weekly_hours_typical: "99" }, dynamic).ok).toBe(false);
  });

  it("stores grade checkboxes as sorted numbers", () => {
    const result = parseStep(step(3), { grade_levels: ["12", "9"] }, dynamic);
    expect(result.ok && result.data.grade_levels).toEqual([9, 12]);
  });

  it("normalizes keywords", () => {
    const result = parseStep(step(1), { name: "Chess", activity_type_id: TYPE_ID, primary_category_id: CAT_A, tags: "Chess, chess ,  Board Games" }, dynamic);
    expect(result.ok && result.data.tags).toEqual(["chess", "board games"]);
  });

  it("requires name, type and main category on step 1 even for drafts", () => {
    const result = parseStep(step(1), { name: "" }, dynamic);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["activity_type_id", "name", "primary_category_id"]);
  });

  it("only accepts categories from this school", () => {
    const result = parseStep(step(1), { name: "Chess", activity_type_id: TYPE_ID, primary_category_id: "44444444-4444-4444-8444-444444444444" }, dynamic);
    expect(result.ok).toBe(false);
  });

  it("splits values into activity, profile and category updates and clears hidden answers", () => {
    const parsed = parseStep(step(8), { has_fees: "NO", fee_amount: "40", fee_notes: "old" }, dynamic);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { profile } = splitForDatabase(step(8), parsed.data);
    expect(profile).toMatchObject({ has_fees: "NO", fee_amount: null, fee_notes: null });

    const identity = parseStep(step(1), { name: "Chess", activity_type_id: TYPE_ID, primary_category_id: CAT_A, additional_category_ids: [CAT_B] }, dynamic);
    if (!identity.ok) throw new Error("expected ok");
    const split = splitForDatabase(step(1), identity.data);
    expect(split.activity).toMatchObject({ name: "Chess", activity_type_id: TYPE_ID });
    expect(split.categories).toEqual({ primary: CAT_A, additional: [CAT_B] });
  });
});

function record(overrides: Partial<ActivityRecord["profile"]> = {}): ActivityRecord {
  const profile = Object.fromEntries(ALL_FIELDS.filter((f) => f.target === "profile").map((f) => [f.name, f.kind === "checkboxes" || f.kind === "lines" ? [] : null]));
  return {
    activity: { id: "a", schoolId: "s", slug: "chess", name: "Chess", shortName: null, activityTypeId: TYPE_ID, typeName: "Club", tags: ["chess"], isRetired: false, updatedAt: "2026-11-01T00:00:00Z" },
    categories: [{ id: CAT_A, name: "Recreation", code: "RECREATION", colorKey: "recreation", isPrimary: true }],
    profile: { ...profile, status: "DRAFT", ...overrides } as ActivityRecord["profile"],
    meetings: [],
    events: [],
    year: { id: "y", label: "2026-2027", startDate: "2026-08-12", endDate: "2027-05-28" },
  };
}

describe("completeness", () => {
  it("counts required answers and lists what is missing by step", () => {
    const c = computeCompleteness(toFormValues(record({ summary: "Fun" })));
    expect(c.requiredTotal).toBe(16);
    expect(c.requiredDone).toBe(4); // name, type, main category, summary
    expect(c.missing.find((m) => m.key === "description")?.step).toBe(2);
    expect(c.steps[1]).toBe("complete");
    expect(c.steps[2]).toBe("incomplete");
    expect(c.steps[5]).toBe("optional"); // the schedule requirement is added as an extra check
  });

  it("reaches 100% when every required answer exists", () => {
    const c = computeCompleteness(
      toFormValues(
        record({
          summary: "s", description: "d", what_students_do: "w", nature: "MIXED", join_type: "OPEN",
          experience_level: "NONE", join_after_start: "YES", join_steps: "j", weekly_hours_typical: 2, seasons: ["FALL"],
          sponsor_names: "Ms. P", contact_email: "p@school.org", has_fees: "NO",
        }),
      ),
    );
    expect(c.missing).toEqual([]);
    expect(c.percent).toBe(100);
  });

  it("includes extra checks such as a meeting schedule", () => {
    const c = computeCompleteness(toFormValues(record()), [{ key: "meeting_schedule", label: "Meeting schedule", step: 5, done: false }]);
    expect(c.steps[5]).toBe("incomplete");
    expect(c.missing.some((m) => m.key === "meeting_schedule")).toBe(true);
  });
});

describe("friendly database errors", () => {
  it("lists missing required answers by their questionnaire labels", () => {
    const message = describeDatabaseError({ code: "23514", hint: "missing_required_fields", message: "Some required information is missing: summary, has_fees" });
    expect(message).toContain("One-sentence summary");
    expect(message).toContain("Are there participation fees or dues?");
  });
  it("hides raw permission errors", () => {
    expect(describeDatabaseError({ code: "42501", message: "new row violates row-level security policy" })).toBe(
      "You don't have permission to make that change.",
    );
  });
});

describe("formatting for students", () => {
  it("formats weekly hours", () => {
    expect(formatWeeklyHours(null, null, null)).toBe("Not provided");
    expect(formatWeeklyHours(2, 4, 10)).toBe("About 4 hrs/week (2–10 depending on the week)");
    expect(formatWeeklyHours(null, 1, null)).toBe("About 1 hr/week");
  });
  it("formats grades, seasons and fees", () => {
    expect(formatGrades([])).toBe("All grades");
    expect(formatGrades([9, 10, 11, 12])).toBe("Grades 9–12");
    expect(formatGrades([9, 11])).toBe("Grades 9, 11");
    expect(formatSeasons(["SPRING", "FALL"])).toBe("Fall, Spring");
    expect(formatSeasons(["FALL", "YEAR_ROUND"])).toBe("Year-round");
    expect(formatFee("NO", null)).toBe("No fees");
    expect(formatFee("YES", 40)).toBe("$40");
    expect(formatFee(null, null)).toBe("Not provided");
  });
});
