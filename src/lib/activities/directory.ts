// Student Explore directory: search, combinable filters and sorting. Pure functions over published
// activity records, driven by URL search params so results are linkable and work without JavaScript.
// Decisions: docs/decisions/009-explore-filters.md.
import type { ExperienceLevel, JoinType, Season, TeamFormat } from "./catalog";
import type { ActivityRecord } from "./records";
import { computeJoinStatus, type JoinState } from "./join-status";
import { joinInputFor } from "./join-input";
import { JOIN_EVENT_TYPES, eventLocalDate } from "./schedule";
import { parsePeople } from "./people";

// ------------------------------------------------------------------------------------------------
// Buckets (product decisions for NNHS; school-agnostic code)
// ------------------------------------------------------------------------------------------------
export type TimeOfDay = "BEFORE" | "DURING" | "AFTER" | "EVENING" | "WEEKEND";

export const TIME_OF_DAY_OPTIONS: { value: TimeOfDay; label: string; description: string }[] = [
  { value: "BEFORE", label: "Before school", description: "Starts before 7:45 AM" },
  { value: "DURING", label: "During the school day", description: "Lunch, advisory or class periods" },
  { value: "AFTER", label: "After school", description: "Starts 3:10–6:00 PM" },
  { value: "EVENING", label: "Evening", description: "Starts at 6:00 PM or later" },
  { value: "WEEKEND", label: "Weekend", description: "Meets on Saturday or Sunday" },
];

const BEFORE_SCHOOL_END = "07:45";
const AFTER_SCHOOL_START = "15:10";
const EVENING_START = "18:00";

/** Which times of day a single weekly meeting falls in. */
export function meetingTimesOfDay(meeting: { recurrence_type: string; weekdays: number[]; start_time: string | null }): TimeOfDay[] {
  if (meeting.recurrence_type === "VARIES" || !meeting.start_time) return [];
  const start = meeting.start_time.slice(0, 5);
  const result = new Set<TimeOfDay>();
  const weekdays = meeting.weekdays.filter((d) => d <= 5);
  if (meeting.weekdays.some((d) => d >= 6)) result.add("WEEKEND");
  if (weekdays.length > 0) {
    if (start < BEFORE_SCHOOL_END) result.add("BEFORE");
    else if (start >= EVENING_START) result.add("EVENING");
    else if (start >= AFTER_SCHOOL_START) result.add("AFTER");
    else result.add("DURING");
  }
  return [...result];
}

export type HoursBucket = "LT2" | "2TO5" | "5TO10" | "10PLUS";

export const HOURS_OPTIONS: { value: HoursBucket; label: string }[] = [
  { value: "LT2", label: "Under 2 hrs/week" },
  { value: "2TO5", label: "2–5 hrs/week" },
  { value: "5TO10", label: "5–10 hrs/week" },
  { value: "10PLUS", label: "10+ hrs/week" },
];

/** Bucket for the typical weekly hours (null when staff didn't answer). */
export function hoursBucket(typical: number | null): HoursBucket | null {
  if (typical === null) return null;
  if (typical < 2) return "LT2";
  if (typical < 5) return "2TO5";
  if (typical < 10) return "5TO10";
  return "10PLUS";
}

export const AVAILABILITY_OPTIONS: { value: JoinState; label: string }[] = [
  { value: "OPEN_NOW", label: "Open now" },
  { value: "ROLLING", label: "Join any time" },
  { value: "UPCOMING", label: "Opening soon" },
  { value: "CLOSED", label: "Closed for this season" },
];

/** Individual/team filter. Activities marked "Both" match either choice. */
export const TEAM_FILTER_OPTIONS: { value: Exclude<TeamFormat, "BOTH">; label: string }[] = [
  { value: "INDIVIDUAL", label: "Individual-based" },
  { value: "TEAM", label: "Team-based" },
];

export const STYLE_OPTIONS = [
  { value: "competitive", label: "Competitive" },
  { value: "noncompetitive", label: "Not competitive" },
] as const;

export const SORT_OPTIONS = [
  { value: "name", label: "Name (A–Z)" },
  { value: "hours", label: "Lowest time commitment" },
  { value: "deadline", label: "Soonest join deadline" },
  { value: "updated", label: "Recently updated" },
] as const;
export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

// ------------------------------------------------------------------------------------------------
// Query (parsed from URL search params)
// ------------------------------------------------------------------------------------------------
export type ExploreQuery = {
  q: string;
  categories: string[];
  types: string[];
  days: number[];
  times: TimeOfDay[];
  hours: HoursBucket[];
  experience: ExperienceLevel[];
  join: JoinType[];
  availability: JoinState[];
  seasons: Season[];
  formats: Exclude<TeamFormat, "BOTH">[];
  weekend: boolean;
  /** Only activities where students can earn service hours. */
  service: boolean;
  style: "competitive" | "noncompetitive" | null;
  sort: SortKey;
};

type Params = Record<string, string | string[] | undefined>;

const list = (params: Params, key: string): string[] => {
  const raw = params[key];
  const values = Array.isArray(raw) ? raw : raw === undefined ? [] : [raw];
  return [...new Set(values.flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean))];
};
const oneOf = <T extends string>(values: string[], allowed: readonly T[]) => values.filter((v): v is T => (allowed as readonly string[]).includes(v));

export function parseExploreQuery(params: Params): ExploreQuery {
  const q = (Array.isArray(params.q) ? params.q[0] : params.q) ?? "";
  const sortRaw = (Array.isArray(params.sort) ? params.sort[0] : params.sort) ?? "name";
  const style = (Array.isArray(params.style) ? params.style[0] : params.style) ?? "";
  return {
    q: q.slice(0, 100),
    categories: list(params, "category").slice(0, 20),
    types: list(params, "type").slice(0, 20),
    days: list(params, "day").map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7),
    times: oneOf(list(params, "time"), ["BEFORE", "DURING", "AFTER", "EVENING", "WEEKEND"] as const),
    hours: oneOf(list(params, "hours"), ["LT2", "2TO5", "5TO10", "10PLUS"] as const),
    experience: oneOf(list(params, "experience"), ["NONE", "BEGINNER_FRIENDLY", "SOME_HELPFUL", "ADVANCED"] as const),
    join: oneOf(list(params, "join"), ["OPEN", "APPLICATION", "TRYOUT", "AUDITION", "INVITATION", "COURSE_BASED", "OTHER"] as const),
    availability: oneOf(list(params, "open"), ["OPEN_NOW", "ROLLING", "UPCOMING", "CLOSED"] as const),
    seasons: oneOf(list(params, "season"), ["FALL", "WINTER", "SPRING", "SUMMER", "YEAR_ROUND"] as const),
    formats: oneOf(list(params, "format"), ["INDIVIDUAL", "TEAM"] as const),
    weekend: list(params, "weekend").includes("1"),
    service: list(params, "service").includes("1"),
    style: style === "competitive" || style === "noncompetitive" ? style : null,
    sort: (SORT_OPTIONS.some((o) => o.value === sortRaw) ? sortRaw : "name") as SortKey,
  };
}

/** Number of active filters (search and sort excluded). */
export function activeFilterCount(q: ExploreQuery): number {
  return (
    q.categories.length + q.types.length + q.days.length + q.times.length + q.hours.length + q.experience.length +
    q.join.length + q.availability.length + q.seasons.length + q.formats.length + (q.weekend ? 1 : 0) + (q.service ? 1 : 0) + (q.style ? 1 : 0)
  );
}

// ------------------------------------------------------------------------------------------------
// Matching
// ------------------------------------------------------------------------------------------------
/** Lowercase, accent-free, single-spaced text for forgiving keyword matching. */
export function normalizeText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9&+#]+/g, " ")
    .trim();
}

function searchableText(record: ActivityRecord): string {
  const { activity, profile } = record;
  return normalizeText(
    [
      activity.name,
      activity.typeName,
      profile.summary,
      profile.what_we_do,
      profile.typical_session,
      ...parsePeople(profile.sponsors).map((p) => p.name),
      ...record.categories.map((c) => c.name),
      ...activity.tags,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/** Every search word must appear somewhere (in any order). */
export function matchesSearch(record: ActivityRecord, q: string): boolean {
  const words = normalizeText(q).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const haystack = searchableText(record);
  return words.every((w) => haystack.includes(w));
}

const anyOf = <T>(selected: T[], values: T[]) => selected.length === 0 || selected.some((s) => values.includes(s));

/** Filters combine with AND across groups and OR within a group. */
export function matchesFilters(record: ActivityRecord, q: ExploreQuery, joinState: JoinState): boolean {
  const { profile, meetings } = record;
  const meetingDays = meetings.filter((m) => m.recurrence_type !== "VARIES").flatMap((m) => m.weekdays);
  const times = [...new Set(meetings.flatMap(meetingTimesOfDay))];
  const bucket = hoursBucket(profile.weekly_hours_typical);
  const weekend = profile.weekend_commitment === "YES" || times.includes("WEEKEND");
  const competitive = profile.natures.includes("COMPETITIVE");

  return (
    anyOf(q.categories, record.categories.map((c) => c.code)) &&
    anyOf(q.types, [record.activity.activityTypeId]) &&
    anyOf(q.days, meetingDays) &&
    anyOf(q.times, times) &&
    anyOf(q.hours, bucket ? [bucket] : []) &&
    anyOf(q.experience, profile.experience_level ? [profile.experience_level] : []) &&
    anyOf(q.join, profile.join_type ? [profile.join_type] : []) &&
    anyOf(q.availability, [joinState]) &&
    anyOf(q.seasons, profile.seasons.includes("YEAR_ROUND") ? ["FALL", "WINTER", "SPRING", "YEAR_ROUND"] : profile.seasons) &&
    anyOf(q.formats, profile.team_format === "BOTH" ? ["INDIVIDUAL", "TEAM"] : profile.team_format ? [profile.team_format] : []) &&
    (!q.weekend || weekend) &&
    (!q.service || profile.service_hours === "YES" || profile.service_hours === "VARIES") &&
    (q.style === null || (q.style === "competitive" ? competitive : !competitive))
  );
}

/** Soonest upcoming join deadline (window close or tryout/audition/application date), if any. */
export function nextJoinDeadline(record: ActivityRecord, timeZone: string, today: string): string | null {
  const dates = [
    record.profile.join_window_end,
    ...record.events
      .filter((e) => JOIN_EVENT_TYPES.includes(e.event_type) && e.event_status !== "CANCELLED")
      .map((e) => eventLocalDate(e, timeZone)),
  ].filter((d): d is string => Boolean(d) && (d as string) >= today);
  return dates.sort()[0] ?? null;
}

export type DirectoryEntry = { record: ActivityRecord; joinState: JoinState };

export function exploreActivities(records: ActivityRecord[], q: ExploreQuery, timeZone: string, today: string): DirectoryEntry[] {
  const entries = records
    .map((record) => ({ record, joinState: computeJoinStatus(joinInputFor(record, timeZone), today).state }))
    .filter((e) => matchesSearch(e.record, q.q) && matchesFilters(e.record, q, e.joinState));

  const byName = (a: DirectoryEntry, b: DirectoryEntry) => a.record.activity.name.localeCompare(b.record.activity.name);
  const nullsLast = (a: number | string | null, b: number | string | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : a < b ? -1 : a > b ? 1 : 0);

  switch (q.sort) {
    case "hours":
      return entries.sort((a, b) => nullsLast(a.record.profile.weekly_hours_typical, b.record.profile.weekly_hours_typical) || byName(a, b));
    case "deadline":
      return entries.sort(
        (a, b) => nullsLast(nextJoinDeadline(a.record, timeZone, today), nextJoinDeadline(b.record, timeZone, today)) || byName(a, b),
      );
    case "updated":
      return entries.sort((a, b) => b.record.profile.updated_at.localeCompare(a.record.profile.updated_at) || byName(a, b));
    default:
      return entries.sort(byName);
  }
}

/** How many published activities are in each category (for the category buttons). */
export function categoryCounts(records: ActivityRecord[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const r of records) for (const c of r.categories) counts.set(c.code, (counts.get(c.code) ?? 0) + 1);
  return counts;
}
