import {
  activeFilterCount,
  exploreActivities,
  hoursBucket,
  matchesSearch,
  meetingTimesOfDay,
  nextJoinDeadline,
  normalizeText,
  parseExploreQuery,
} from "@/lib/activities/directory";
import { buildCompareRows, parseCompareIds } from "@/lib/activities/compare";
import { ALL_FIELDS } from "@/lib/activities/questionnaire";
import type { ActivityRecord } from "@/lib/activities/records";
import type { ActivityEvent, Meeting } from "@/lib/activities/schedule";

const TZ = "America/Chicago";
const TODAY = "2026-11-29";

function meeting(over: Partial<Meeting>): Meeting {
  return {
    id: crypto.randomUUID(), school_id: "s", activity_id: "a", profile_id: "p", title: null, recurrence_type: "WEEKLY",
    weekdays: [2], month_weeks: [], start_time: "15:30:00", end_time: "17:00:00", start_date: null, end_date: null, season: null, location: null,
    attendance_requirement: "REQUIRED", schedule_precision: "EXACT", notes: null, sort_order: 1, created_by: null, updated_by: null,
    created_at: "2026-08-01T00:00:00Z", updated_at: "2026-08-01T00:00:00Z", ...over,
  };
}

function event(over: Partial<ActivityEvent>): ActivityEvent {
  return {
    id: crypto.randomUUID(), school_id: "s", activity_id: "a", profile_id: "p", title: "Tryouts", event_type: "TRYOUT",
    starts_at: "2026-12-10T21:30:00Z", ends_at: null, all_day: false, location: null, attendance_requirement: "REQUIRED",
    event_status: "CONFIRMED", description: null, external_url: null, travel_note: null, show_on_calendar: true,
    created_by: null, updated_by: null, created_at: "2026-08-01T00:00:00Z", updated_at: "2026-08-01T00:00:00Z", ...over,
  };
}

function activity(name: string, over: { profile?: Record<string, unknown>; meetings?: Meeting[]; events?: ActivityEvent[]; categories?: string[]; typeId?: string; tags?: string[] } = {}): ActivityRecord {
  const blank = Object.fromEntries(
    ALL_FIELDS.filter((f) => f.target === "profile").map((f) => [f.name, f.kind === "checkboxes" || f.kind === "lines" || f.kind === "people" ? [] : null]),
  );
  return {
    activity: { id: crypto.randomUUID(), schoolId: "s", slug: name.toLowerCase(), name, activityTypeId: over.typeId ?? "club", typeName: "Club", tags: over.tags ?? [], picture: null, isRetired: false, updatedAt: "2026-08-01T00:00:00Z" },
    categories: (over.categories ?? ["STEM"]).map((code, i) => ({ id: code, name: code === "STEM" ? "STEM" : code, code, colorKey: "stem", isPrimary: i === 0 })),
    profile: { ...blank, status: "PUBLISHED", updated_at: "2026-08-01T00:00:00Z", ...over.profile } as ActivityRecord["profile"],
    meetings: over.meetings ?? [],
    events: over.events ?? [],
    year: { id: "y", label: "2026-2027", startDate: "2026-08-12", endDate: "2027-05-28" },
  };
}

describe("time of day buckets", () => {
  // Before an administrator enters the school's hours, 7:45 AM to 3:10 PM counts.
  it.each([
    ["07:00", ["BEFORE"]],
    ["07:45", ["DURING"]],
    ["11:30", ["DURING"]],
    ["15:10", ["AFTER"]],
    ["17:59", ["AFTER"]],
    ["18:00", ["EVENING"]],
  ])("a weekday meeting starting %s is %j", (start, expected) => {
    expect(meetingTimesOfDay({ recurrence_type: "WEEKLY", weekdays: [1], start_time: `${start}:00` }, [])).toEqual(expected);
  });
  it("marks Saturday meetings as weekend", () => {
    expect(meetingTimesOfDay({ recurrence_type: "WEEKLY", weekdays: [6], start_time: "09:00:00" }, [])).toEqual(["WEEKEND"]);
    expect(meetingTimesOfDay({ recurrence_type: "WEEKLY", weekdays: [3, 6], start_time: "16:00:00" }, [])).toEqual(["AFTER", "WEEKEND"]);
  });
  it("ignores varying schedules", () => {
    expect(meetingTimesOfDay({ recurrence_type: "VARIES", weekdays: [], start_time: null }, [])).toEqual([]);
  });
  it("goes by the school's own hours, which can be different on some days", () => {
    const hours = [{ weekday: 1, start: "08:30", end: "15:30" }, { weekday: 3, start: "09:30", end: "15:30" }];
    const on = (weekdays: number[], start_time: string) => meetingTimesOfDay({ recurrence_type: "WEEKLY", weekdays, start_time }, hours);
    expect([on([1], "08:00:00"), on([1], "15:10:00"), on([1], "15:30:00")]).toEqual([["BEFORE"], ["DURING"], ["AFTER"]]);
    expect([on([3], "09:00:00"), on([1, 3], "09:00:00")]).toEqual([["BEFORE"], ["DURING", "BEFORE"]]);
    expect(on([5], "08:00:00")).toEqual(["BEFORE"]); // no school on Fridays: like the other days
  });
});

describe("weekly hours buckets", () => {
  it.each([
    [0.5, "LT2"], [1.9, "LT2"], [2, "2TO5"], [4.5, "2TO5"], [5, "5TO10"], [9.9, "5TO10"], [10, "10PLUS"], [null, null],
  ])("%s hours -> %s", (hours, bucket) => {
    expect(hoursBucket(hours as number | null)).toBe(bucket);
  });
});

describe("query parsing", () => {
  it("reads repeated and comma-separated params and drops junk", () => {
    const q = parseExploreQuery({ q: "robots", category: ["STEM", "ARTS"], day: "1,9,x", hours: "LT2", sort: "evil", style: "competitive", service: "1", weekend: "1", experience: "NONE" });
    expect(q).toMatchObject({ q: "robots", categories: ["STEM", "ARTS"], days: [1], hours: ["LT2"], sort: "name", style: "competitive", service: true });
    // Filters that no longer exist (weekend, experience) in an old link do nothing.
    expect(activeFilterCount(q)).toBe(6); // 2 categories, 1 day, 1 hours, service, style
  });
});

describe("search", () => {
  const r = activity("Science Olympiad", {
    profile: { summary: "Build devices and compete", sponsors: [{ name: "Ms. Patel", title: "Sponsor" }] },
    tags: ["engineering"],
  });
  it("matches any order, any case, ignoring punctuation and accents", () => {
    expect(matchesSearch(r, "  COMPETE science ")).toBe(true);
    expect(matchesSearch(r, "engineering")).toBe(true);
    expect(matchesSearch(r, "olympiad chess")).toBe(false);
    expect(matchesSearch(r, "patel")).toBe(true); // sponsor names are searchable
    expect(normalizeText("Café  Club!")).toBe("cafe club");
  });
});

describe("filters and sorting", () => {
  const chess = activity("Chess", {
    categories: ["RECREATION"],
    profile: { team_format: "INDIVIDUAL", natures: ["RECREATIONAL"], join_any_time: "YES", seasons: ["YEAR_ROUND"] },
    meetings: [meeting({ weekdays: [3], start_time: "15:30:00" })],
  });
  const robotics = activity("Robotics", {
    categories: ["STEM"],
    profile: { team_format: "BOTH", natures: ["COMPETITIVE"], join_any_time: "NO", seasons: ["FALL", "WINTER"], updated_at: "2026-11-20T00:00:00Z" },
    meetings: [meeting({ weekdays: [1, 3], start_time: "15:15:00" }), meeting({ weekdays: [6], start_time: "09:00:00", end_time: "12:00:00" })],
    events: [event({ starts_at: "2026-12-10T21:30:00Z" })],
  });
  const jazz = activity("Jazz Band", {
    categories: ["ARTS"],
    profile: { team_format: "TEAM", natures: ["CREATIVE"], seasons: ["SPRING"] },
    meetings: [meeting({ weekdays: [2], start_time: "07:00:00", end_time: null })],
  });
  const all = [robotics, jazz, chess];
  const run = (params: Record<string, string | string[]>) => exploreActivities(all, parseExploreQuery(params), TZ, TODAY, []).map((e) => e.record.activity.name);

  it("sorts A to Z by default", () => {
    expect(run({})).toEqual(["Chess", "Jazz Band", "Robotics"]);
  });
  it("combines filters with AND across groups and OR within a group", () => {
    expect(run({ day: ["3"] })).toEqual(["Chess", "Robotics"]);
    expect(run({ day: ["3"], hours: ["LT2"] })).toEqual(["Chess"]);
    expect(run({ category: ["STEM", "ARTS"] })).toEqual(["Jazz Band", "Robotics"]);
  });
  it("filters by time of day, style and season", () => {
    expect(run({ time: "BEFORE" })).toEqual(["Jazz Band"]);
    expect(run({ time: "AFTER" })).toEqual(["Chess", "Robotics"]);
    expect(run({ time: "WEEKEND" })).toEqual(["Robotics"]);
    expect(run({ style: "competitive" })).toEqual(["Robotics"]);
    expect(run({ style: "noncompetitive" })).toEqual(["Chess", "Jazz Band"]);
    expect(run({ season: "FALL" })).toEqual(["Chess", "Robotics"]); // year-round counts for every season
  });
  it("filters individual vs team, with 'Both' matching either", () => {
    expect(run({ format: "TEAM" })).toEqual(["Jazz Band", "Robotics"]);
    expect(run({ format: "INDIVIDUAL" })).toEqual(["Chess", "Robotics"]);
  });
  it("filters by whether students can join now", () => {
    expect(run({ open: "ROLLING" })).toEqual(["Chess"]);
    expect(run({ open: "UPCOMING" })).toEqual(["Robotics"]);
  });
  it("filters by whether students can earn service hours", () => {
    const helpers = activity("Helpers", { profile: { service_hours: "YES" } });
    const mixed = activity("Mixed", { profile: { service_hours: "NO" } });
    const found = (params: Record<string, string>) => exploreActivities([helpers, mixed, chess], parseExploreQuery(params), TZ, TODAY, []).map((e) => e.record.activity.name);
    expect(found({ service: "1" })).toEqual(["Helpers"]);
    expect(found({})).toEqual(["Chess", "Helpers", "Mixed"]);
    expect(activeFilterCount(parseExploreQuery({ service: "1" }))).toBe(1);
  });
  it("filters by hours in the busiest weeks, and leaves out activities whose hours aren't known", () => {
    const seasonal = activity("Seasonal", { meetings: [meeting({ start_time: "15:30:00", end_time: "16:30:00" }), meeting({ weekdays: [4], start_time: "15:30:00", end_time: "17:00:00", start_date: "2027-01-04", end_date: "2027-03-31" })] });
    const found = (hours: string) => exploreActivities([seasonal], parseExploreQuery({ hours }), TZ, TODAY, []).length;
    expect([found("LT2"), found("2TO5")]).toEqual([0, 1]);
    expect(run({ hours: ["LT2", "2TO5", "5TO10", "10PLUS"] })).toEqual(["Chess", "Robotics"]);
  });
  it("sorts by lowest commitment (unknown last), soonest deadline and recent updates", () => {
    expect(run({ sort: "hours" })).toEqual(["Chess", "Robotics", "Jazz Band"]);
    expect(run({ sort: "deadline" })[0]).toBe("Robotics");
    expect(run({ sort: "updated" })[0]).toBe("Robotics");
  });
  it("finds the next join deadline from windows and tryout events", () => {
    expect(nextJoinDeadline(robotics, TZ, TODAY)).toBe("2026-12-10");
    expect(nextJoinDeadline(chess, TZ, TODAY)).toBeNull();
  });
  it("combines search with filters", () => {
    expect(run({ q: "band", time: "BEFORE" })).toEqual(["Jazz Band"]);
    expect(run({ q: "band", time: "AFTER" })).toEqual([]);
  });
});

describe("compare", () => {
  const a = activity("Science Olympiad", { profile: { summary: "Build and test" }, meetings: [meeting({ title: "Practice" })] });
  const b = activity("Science Bowl", { profile: { summary: "Buzzer quiz" } });
  const rows = buildCompareRows([a, b], TZ, TODAY);

  it("gives every row exactly one aligned cell per activity", () => {
    for (const row of rows) expect(row.cells).toHaveLength(2);
    expect(rows.map((r) => r.key)).toContain("schedule");
  });
  it("lines up schedules side by side and says 'Not provided' when missing", () => {
    const schedule = rows.find((r) => r.key === "schedule")!;
    expect(schedule.cells[0]![0]).toBe("Practice: Tuesdays · 3:30–5:00 PM");
    expect(schedule.cells[1]).toEqual(["Not provided"]);
    expect(rows.find((r) => r.key === "members")!.cells).toEqual([["Not provided"], ["Not provided"]]);
  });
  it("compares service hours, and the hours per week worked out from the meetings", () => {
    const kite = activity("Kite Club", { profile: { service_hours: "YES" } });
    expect(buildCompareRows([kite, b], TZ, TODAY).find((r) => r.key === "service")!.cells).toEqual([["Yes"], ["Not provided"]]);
    expect(rows.find((r) => r.key === "hours")!.cells).toEqual([["About 1.5 hrs/week"], ["Not provided"]]);
  });
  it("never ranks activities", () => {
    expect(rows.some((r) => /best|rank|score|recommended/i.test(r.label))).toBe(false);
  });
  it("accepts 2-4 unique valid ids from the link", () => {
    const id = "00000000-0000-4000-c000-000000000001";
    expect(parseCompareIds(`${id},${id},nope,${"-".repeat(36)}`)).toEqual([id]);
    const many = Array.from({ length: 6 }, (_, i) => `00000000-0000-4000-c000-00000000000${i}`);
    expect(parseCompareIds(many.join(","))).toHaveLength(4);
  });
});
