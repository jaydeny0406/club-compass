import { computeCompleteness } from "@/lib/activities/completeness";
import { ALL_FIELDS, STEPS, getStep } from "@/lib/activities/questionnaire";
import { toFormValues, type ActivityRecord } from "@/lib/activities/records";
import { countWords, parseStep, splitForDatabase } from "@/lib/validation/activity";
import { describeDatabaseError } from "@/lib/activities/errors";
import { formatSeasons } from "@/lib/activities/format";
import { formatPerson, parsePeople } from "@/lib/activities/people";

const TYPE_ID = "11111111-1111-4111-8111-111111111111";
const CAT_A = "22222222-2222-4222-8222-222222222222";
const CAT_B = "33333333-3333-4333-8333-333333333333";
const dynamic = { activityTypeIds: [TYPE_ID], categoryIds: [CAT_A, CAT_B] };
const step = (n: number) => getStep(n)!;
const slug = (name: string) => STEPS.find((st) => st.slug === name)!;

describe("questionnaire definition", () => {
  it("has six sections plus review, in the agreed order", () => {
    expect(STEPS.map((s) => `${s.number}:${s.slug}`)).toEqual([
      "1:identity", "2:about", "3:time", "4:events", "5:contact", "6:joining", "7:review",
    ]);
  });
  it("no longer asks the removed questions", () => {
    const names = ALL_FIELDS.map((f) => f.name);
    const removed2026_11_29 = ["goals", "ideal_student", "travel_required", "overnight_travel", "seasonal_variation", "busy_periods", "has_fees", "fee_amount"];
    const removed2026_11_30 = [
      "short_name", "description", "what_students_do", "weekly_hours_min", "outside_work", "evening_commitment",
      "join_after_start", "grade_levels", "prerequisites", "course_prerequisites", "join_steps", "question_instructions", "join_window_start",
    ];
    const removed2026_12_26 = [
      "what_we_do", "weekly_hours_typical", "weekly_hours_max", "weekend_commitment", "contact_email", "next_meeting_info", "stay_in_touch",
      "experience_level", "experience_notes", "max_participants", "service_hours_notes", "travel", "travel_notes", "dues", "dues_notes",
    ];
    for (const removed of [...removed2026_11_29, ...removed2026_11_30, ...removed2026_12_26]) {
      expect(names).not.toContain(removed);
    }
    expect(ALL_FIELDS.find((f) => f.name === "natures")?.kind).toBe("checkboxes");
    expect(ALL_FIELDS.find((f) => f.name === "sponsors")?.kind).toBe("people");
    expect(ALL_FIELDS.find((f) => f.name === "student_leaders")?.kind).toBe("people");
  });
  it("calls the activity type 'Activity format' and the summary just 'Summary'", () => {
    expect(ALL_FIELDS.find((f) => f.name === "activity_type_id")?.label).toBe("Activity format");
    expect(ALL_FIELDS.find((f) => f.name === "summary")).toMatchObject({ label: "Summary", maxWords: 200 });
  });
  it("puts required questions at the top of every step", () => {
    for (const s of STEPS) {
      const required = s.fields.map((f) => Boolean(f.required));
      expect(required, s.slug).toEqual([...required].sort((a, b) => Number(b) - Number(a)));
    }
    // The schedule step's requirement is a meeting time or these notes.
    expect(slug("time").fields[0]?.name).toBe("schedule_notes");
  });
  it("asks about service hours in “What it is”, without requiring it", () => {
    const field = slug("about").fields.find((f) => f.name === "service_hours");
    expect(field).toMatchObject({ label: "Can students earn service hours?" });
    expect(field?.required).toBeFalsy();
    expect(field?.options?.map((o) => o.label)).toEqual(["Yes", "No"]);
  });
  it("lists the ways to join without explaining them", () => {
    const options = slug("joining").fields.find((f) => f.name === "join_type")!.options!;
    expect(options.length).toBeGreaterThan(5);
    expect(options.every((o) => !o.description)).toBe(true);
  });
  it("never offers “A mix”, since several styles can be chosen", () => {
    const words = ALL_FIELDS.flatMap((f) => f.options ?? []).flatMap((o) => [o.label, o.description ?? ""]);
    expect(words.join("\n")).not.toMatch(/\ba mix\b/i);
  });
  it("uses unique field names", () => {
    const names = ALL_FIELDS.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it("requires the same fields the database checks before publishing", () => {
    // Keep in sync with private.profile_missing_fields() in the activity_profiles migration.
    const required = ALL_FIELDS.filter((f) => f.required && f.target !== "activity").map((f) => f.missingKey ?? f.name).sort();
    // The schedule requirement is checked separately (a meeting row or schedule notes).
    expect(required).toEqual(["primary_category", "summary", "team_format"]);
  });
});

describe("draft validation", () => {
  it("accepts an empty step so partial work always saves", () => {
    const result = parseStep(step(2), {}, dynamic);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.summary).toBeNull();
  });

  it("trims text and turns blanks into empty answers", () => {
    const result = parseStep(step(2), { summary: "  Fun club  ", typical_session: "   " }, dynamic);
    expect(result.ok && result.data.summary).toBe("Fun club");
    expect(result.ok && result.data.typical_session).toBeNull();
  });

  it("allows a summary of up to 200 words, not characters", () => {
    const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
    expect(countWords("  two\n\nwords  ")).toBe(2);
    expect(countWords("   ")).toBe(0);
    expect(parseStep(step(2), { summary: words(200) }, dynamic).ok).toBe(true);
    const result = parseStep(step(2), { summary: words(201) }, dynamic);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.summary).toBe("Keep this to 200 words or fewer.");
  });

  it("rejects unknown choices", () => {
    const result = parseStep(step(2), { natures: ["SPOOKY"] }, dynamic);
    expect(result.ok).toBe(false);
  });

  it("validates emails and links on the contact step", () => {
    const bad = parseStep(slug("contact"), { student_leaders: [{ name: "Sam", title: "", email: "not-an-email" }], website_url: "example.com", social_links: "https://ok.example\nnope" }, dynamic);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(["social_links", "student_leaders", "website_url"]);

    const good = parseStep(slug("contact"), { student_leaders: [{ name: "Sam", title: "", email: "Sam@Stu.School.org" }], social_links: "https://a.example\n\nhttps://b.example" }, dynamic);
    expect(good.ok && good.data.student_leaders).toEqual([{ name: "Sam", title: null, email: "sam@stu.school.org" }]);
    expect(good.ok && good.data.social_links).toEqual(["https://a.example", "https://b.example"]);
  });

  it("rejects fractional whole-number answers and out-of-range values", () => {
    expect(parseStep(slug("joining"), { approx_participants: "2.5" }, dynamic).ok).toBe(false);
    expect(parseStep(slug("time"), { major_events_per_year: "501" }, dynamic).ok).toBe(false);
    expect(parseStep(slug("time"), { major_events_per_year: "12" }, dynamic)).toMatchObject({ ok: true, data: { major_events_per_year: 12 } });
  });

  it("stores sponsors and student leaders as one entry per person, skipping empty boxes", () => {
    const result = parseStep(slug("contact"), {
      sponsors: [{ name: " Ms. Patel ", title: "Head sponsor" }, { name: "", title: "" }, { name: "Mr. Lee", title: " " }],
      student_leaders: [],
    }, dynamic);
    expect(result.ok && result.data.sponsors).toEqual([{ name: "Ms. Patel", title: "Head sponsor" }, { name: "Mr. Lee", title: null }]);
    expect(result.ok && result.data.student_leaders).toEqual([]);
    if (!result.ok) return;
    expect(splitForDatabase(slug("contact"), result.data).profile.student_leaders).toEqual([]);
  });

  it("asks for a name when a box only has a title, and limits how many people", () => {
    const noName = parseStep(slug("contact"), { student_leaders: [{ name: "", title: "President" }] }, dynamic);
    expect(noName.ok).toBe(false);
    if (!noName.ok) expect(noName.errors.student_leaders).toMatch(/name/);
    const tooMany = parseStep(slug("contact"), { sponsors: Array.from({ length: 11 }, (_, i) => ({ name: `P${i}`, title: "" })) }, dynamic);
    expect(tooMany.ok).toBe(false);
    expect(parseStep(slug("contact"), { sponsors: "not a list" }, dynamic)).toMatchObject({ ok: true, data: { sponsors: [] } });
  });

  it("normalizes keywords", () => {
    const result = parseStep(step(1), { name: "Chess", activity_type_id: TYPE_ID, primary_category_id: CAT_A, tags: "Chess, chess ,  Board Games" }, dynamic);
    expect(result.ok && result.data.tags).toEqual(["chess", "board games"]);
  });

  it("requires name, format and main category on step 1 even for drafts", () => {
    const result = parseStep(step(1), { name: "" }, dynamic);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["activity_type_id", "name", "primary_category_id"]);
  });

  it("only accepts categories from this school", () => {
    const result = parseStep(step(1), { name: "Chess", activity_type_id: TYPE_ID, primary_category_id: "44444444-4444-4444-8444-444444444444" }, dynamic);
    expect(result.ok).toBe(false);
  });

  it("splits values into activity, profile and category updates and clears hidden answers", () => {
    const parsed = parseStep(slug("joining"), { join_type: "OPEN", join_type_other: "stale answer" }, dynamic);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { profile } = splitForDatabase(slug("joining"), parsed.data);
    expect(profile).toMatchObject({ join_type: "OPEN", join_type_other: null });

    const identity = parseStep(step(1), { name: "Chess", activity_type_id: TYPE_ID, primary_category_id: CAT_A, additional_category_ids: [CAT_B] }, dynamic);
    if (!identity.ok) throw new Error("expected ok");
    const split = splitForDatabase(step(1), identity.data);
    expect(split.activity).toMatchObject({ name: "Chess", activity_type_id: TYPE_ID });
    expect(split.categories).toEqual({ primary: CAT_A, additional: [CAT_B] });
    // The main category and the other ones are saved together.
    expect(splitForDatabase(step(1), identity.data, ["additional_category_ids"])).toEqual({ activity: {}, profile: {}, categories: { primary: CAT_A, additional: [CAT_B] } });
    expect(splitForDatabase(step(1), identity.data, ["name"])).toEqual({ activity: { name: "Chess" }, profile: {}, categories: null });
  });

  it("only takes the answers that are new, and those that depend on them", () => {
    const parsed = parseStep(slug("joining"), { join_type: "OPEN", join_type_other: "stale answer", approx_participants: "12" }, dynamic);
    if (!parsed.ok) throw new Error("expected ok");
    const profile = (...changed: string[]) => splitForDatabase(slug("joining"), parsed.data, changed).profile;
    expect(profile("approx_participants")).toEqual({ approx_participants: 12 });
    expect(profile("join_type")).toEqual({ join_type: "OPEN", join_type_other: null });
    expect(profile()).toEqual({});
  });
});

function record(overrides: Partial<ActivityRecord["profile"]> = {}): ActivityRecord {
  const profile = Object.fromEntries(
    ALL_FIELDS.filter((f) => f.target === "profile").map((f) => [f.name, f.kind === "checkboxes" || f.kind === "lines" || f.kind === "people" ? [] : null]),
  );
  return {
    activity: { id: "a", schoolId: "s", slug: "chess", name: "Chess", activityTypeId: TYPE_ID, typeName: "Club", tags: ["chess"], picture: null, isRetired: false, updatedAt: "2026-11-01T00:00:00Z" },
    categories: [{ id: CAT_A, name: "Recreation", code: "RECREATION", colorKey: "recreation", isPrimary: true }],
    profile: { ...profile, status: "DRAFT", ...overrides } as ActivityRecord["profile"],
    meetings: [],
    events: [],
    year: { id: "y", label: "2026-2027", startDate: "2026-08-12", endDate: "2027-05-28" },
  };
}

describe("completeness", () => {
  const schedule = (answered: boolean) => ({ step: 3, answered, required: { key: "meeting_schedule", label: "Meeting schedule" } });

  it("lists only the essentials as missing", () => {
    const c = computeCompleteness(toFormValues(record()), [schedule(false)]);
    expect(c.missing.map((m) => m.key).sort()).toEqual(["meeting_schedule", "summary", "team_format"]);
    expect(c.steps[1]).toBe("answered");
    expect(c.steps[2]).toBe("missing-required");
    expect(c.steps[5]).toBe("not-started");
  });

  it("is ready to publish with the essentials, while the percentage encourages more", () => {
    const c = computeCompleteness(toFormValues(record({ summary: "Fun", team_format: "TEAM" })), [schedule(true)]);
    expect(c.missing).toEqual([]);
    expect(c.percent).toBeGreaterThan(0);
    expect(c.percent).toBeLessThan(50);
    expect(c.steps[3]).toBe("answered");
  });

  it("counts optional answers toward the percentage", () => {
    const few = computeCompleteness(toFormValues(record({ summary: "Fun", team_format: "TEAM" })), [schedule(true)]);
    const more = computeCompleteness(
      toFormValues(record({ summary: "Fun", team_format: "TEAM", typical_session: "d", natures: ["CREATIVE", "SERVICE"], sponsors: [{ name: "Ms. P", title: null }] })),
      [schedule(true)],
    );
    expect(more.answered).toBe(few.answered + 3);
    expect(more.percent).toBeGreaterThan(few.percent);
  });
});

describe("friendly database errors", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists missing required answers by their questionnaire labels", () => {
    const message = describeDatabaseError({ code: "23514", hint: "missing_required_fields", message: "Some required information is missing: summary, meeting_schedule" });
    expect(message).toContain("Summary");
    expect(message).toContain("Meeting schedule");
  });
  it("hides raw permission errors, and keeps them in the server's log", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(describeDatabaseError({ code: "42501", message: "new row violates row-level security policy" })).toBe(
      "You don't have permission to make that change.",
    );
    expect(log).toHaveBeenCalledWith("Database error", { code: "42501", message: "new row violates row-level security policy" });
  });
  it("doesn't log refusals that were meant for the person, and never logs what someone typed", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(describeDatabaseError({ code: "42501", message: "Only an administrator can do this." })).toBe("Only an administrator can do this.");
    expect(describeDatabaseError({ code: "23505", message: "duplicate key value violates unique constraint" })).toContain("already used");
    expect(log).not.toHaveBeenCalled();
    expect(describeDatabaseError({ code: "22P02", message: 'invalid input syntax for type date: "my private note"' })).toContain("Something went wrong");
    expect(JSON.stringify(log.mock.calls)).toContain("22P02");
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  });
});

describe("formatting for students", () => {
  it("formats people and ignores malformed stored entries", () => {
    const people = parsePeople([{ name: "Ms. Patel", title: "Sponsor" }, { name: "  " }, "junk", { name: "Mr. Lee", title: null }]);
    expect(people.map(formatPerson)).toEqual(["Ms. Patel (Sponsor)", "Mr. Lee"]);
    expect(parsePeople(null)).toEqual([]);
  });
  it("formats seasons", () => {
    expect(formatSeasons(["SPRING", "FALL"])).toBe("Fall, Spring");
    expect(formatSeasons(["FALL", "YEAR_ROUND"])).toBe("Year-round");
  });
});
