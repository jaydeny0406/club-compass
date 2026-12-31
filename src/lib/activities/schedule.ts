// Human-readable schedules and events. Pure functions shared by staff and student views.
import type { Database } from "@/types/database";
import { addDays, formatPlainDate, utcToZoned } from "@/lib/dates/zoned";
import type { Option, Season } from "./catalog";

type Enums = Database["public"]["Enums"];
export type RecurrenceType = Enums["recurrence_type"];
export type SchedulePrecision = Enums["schedule_precision"];
export type AttendanceRequirement = Enums["attendance_requirement"];
export type EventType = Enums["event_type"];
export type EventStatus = Enums["event_status"];

export type Meeting = Database["public"]["Tables"]["recurring_meetings"]["Row"];
export type ActivityEvent = Database["public"]["Tables"]["activity_events"]["Row"];

export const WEEKDAYS: { value: number; short: string; long: string }[] = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 7, short: "Sun", long: "Sunday" },
];

export const RECURRENCE_OPTIONS: Option<RecurrenceType>[] = [
  { value: "WEEKLY", label: "Every week" },
  { value: "BIWEEKLY", label: "Every other week" },
  { value: "MONTHLY", label: "Once or twice a month" },
  { value: "VARIES", label: "It varies", description: "No regular pattern. Explain in the notes." },
];

/** Which weeks of the month a monthly meeting falls on. -1 is the last one. */
export const MONTH_WEEK_OPTIONS: { value: number; label: string; short: string }[] = [
  { value: 1, label: "First", short: "1st" },
  { value: 2, label: "Second", short: "2nd" },
  { value: 3, label: "Third", short: "3rd" },
  { value: 4, label: "Fourth", short: "4th" },
  { value: -1, label: "Last", short: "Last" },
];

export const PRECISION_OPTIONS: Option<SchedulePrecision>[] = [
  { value: "EXACT", label: "Exact" },
  { value: "APPROXIMATE", label: "Approximate", description: "Usually, but times can shift." },
  { value: "TENTATIVE", label: "Tentative", description: "Not confirmed yet." },
];

export const ATTENDANCE_OPTIONS: Option<AttendanceRequirement>[] = [
  { value: "REQUIRED", label: "Required" },
  { value: "OPTIONAL", label: "Optional" },
  { value: "VARIES", label: "It varies" },
];

export const EVENT_TYPE_OPTIONS: Option<EventType>[] = [
  { value: "GAME", label: "Game" },
  { value: "MEET", label: "Meet" },
  { value: "COMPETITION", label: "Competition" },
  { value: "TOURNAMENT", label: "Tournament" },
  { value: "PERFORMANCE", label: "Performance" },
  { value: "CONCERT", label: "Concert" },
  { value: "VOLUNTEER_EVENT", label: "Volunteer event" },
  { value: "TRYOUT", label: "Tryout" },
  { value: "AUDITION", label: "Audition" },
  { value: "APPLICATION_DEADLINE", label: "Application deadline" },
  { value: "SPECIAL_MEETING", label: "Special meeting" },
  { value: "CONFERENCE", label: "Conference" },
  { value: "OTHER", label: "Other" },
];

export const EVENT_STATUS_OPTIONS: Option<EventStatus>[] = [
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "TENTATIVE", label: "Tentative" },
  { value: "CANCELLED", label: "Cancelled" },
];

/** Event types that control joining (feed "Can I join?"). */
export const JOIN_EVENT_TYPES: EventType[] = ["TRYOUT", "AUDITION", "APPLICATION_DEADLINE"];

const labelOf = <T extends string>(options: Option<T>[], v: T) => options.find((o) => o.value === v)?.label ?? v;
export const eventTypeLabel = (t: EventType) => labelOf(EVENT_TYPE_OPTIONS, t);
export const seasonLabel = (s: Season) => ({ FALL: "Fall", WINTER: "Winter", SPRING: "Spring", SUMMER: "Summer", YEAR_ROUND: "Year-round" })[s];

/** "15:30:00" -> "3:30 PM" */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number) as [number, number];
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "3:30–5:00 PM" (drops the repeated AM/PM). */
export function formatTimeRange(start: string, end: string | null): string {
  const a = formatTime(start);
  if (!end) return a;
  const b = formatTime(end);
  if (a.slice(-2) === b.slice(-2)) return `${a.slice(0, -3)}–${b}`;
  return `${a}–${b}`;
}

/** [1,3,5] -> "Mon, Wed, Fri"; one day uses the plural long name ("Tuesdays"). */
export function formatWeekdays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 1) return `${WEEKDAYS.find((d) => d.value === sorted[0])?.long ?? ""}s`;
  if (sorted.join() === "1,2,3,4,5") return "Weekdays (Mon–Fri)";
  return sorted.map((d) => WEEKDAYS.find((w) => w.value === d)?.short ?? "").join(", ");
}

/** ["first", "third"] -> "first and third" */
export const listWords = (words: string[]) => (words.length < 2 ? words.join() : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** In calendar order, with "last" at the end. */
const inWeekOrder = (weeks: number[]) => MONTH_WEEK_OPTIONS.filter((w) => weeks.includes(w.value));

const inDayOrder = (days: number[]) => WEEKDAYS.filter((d) => days.includes(d.value));

/** "Second Wednesday of the month", "One Wednesday a month", or "Once a month". */
export function formatMonthlyPattern(days: number[], weeks: number[]): string {
  const dayNames = inDayOrder(days).map((d) => d.long);
  if (dayNames.length === 0) return "Once a month";
  if (weeks.length === 0) return dayNames.length === 1 ? `One ${dayNames[0]} a month` : `Once a month (${dayNames.join(" or ")})`;
  const which = listWords(inWeekOrder(weeks).map((w) => w.label.toLowerCase()));
  return `${which.charAt(0).toUpperCase()}${which.slice(1)} ${listWords(dayNames)} of the month`;
}

/** True when students can only see when it starts. Staff get a reminder to add the end time. */
export function lacksEndTime(m: Pick<Meeting, "start_time" | "end_time">): boolean {
  return m.start_time !== null && m.end_time === null;
}

/** [2] -> "Every other Tuesday"; [1, 3] -> "Every other week on Monday and Wednesday" */
function formatBiweekly(days: number[]): string {
  const names = inDayOrder(days).map((d) => d.long);
  return names.length === 1 ? `Every other ${names[0]}` : `Every other week on ${listWords(names)}`;
}

export type MeetingDescription = {
  title: string;
  /** "Tuesdays · 3:30–5:00 PM": the days and the time together. */
  when: string;
  days: string;
  time: string | null;
  /** "Every week". Null when `when` already says how often. */
  recurrence: string | null;
  dates: string | null;
  location: string | null;
  attendance: string;
  precisionNote: string | null;
  notes: string | null;
};

export type DescribableMeeting = Pick<Meeting, "title" | "recurrence_type" | "weekdays" | "month_weeks" | "start_time" | "end_time" | "start_date" | "end_date" | "season" | "location" | "attendance_requirement" | "schedule_precision" | "notes">;

export function describeMeeting(m: DescribableMeeting): MeetingDescription {
  const varies = m.recurrence_type === "VARIES";
  const days = varies
    ? "Schedule varies"
    : m.recurrence_type === "MONTHLY"
      ? formatMonthlyPattern(m.weekdays, m.month_weeks)
      : m.recurrence_type === "BIWEEKLY"
        ? formatBiweekly(m.weekdays)
        : formatWeekdays(m.weekdays);
  const time = varies ? null : m.start_time ? formatTimeRange(m.start_time, m.end_time) : m.recurrence_type === "MONTHLY" ? null : "time not set";
  let dates: string | null = null;
  if (m.start_date && m.end_date) dates = `${formatPlainDate(m.start_date)} – ${formatPlainDate(m.end_date, true)}`;
  else if (m.start_date) dates = `Starting ${formatPlainDate(m.start_date, true)}`;
  else if (m.end_date) dates = `Until ${formatPlainDate(m.end_date, true)}`;
  if (m.season) dates = dates ? `${seasonLabel(m.season)} · ${dates}` : seasonLabel(m.season);

  return {
    title: m.title ?? "Meeting",
    when: [days, time].filter(Boolean).join(" · "),
    days,
    time,
    recurrence: m.recurrence_type === "WEEKLY" ? labelOf(RECURRENCE_OPTIONS, m.recurrence_type) : null,
    dates,
    location: m.location,
    attendance: labelOf(ATTENDANCE_OPTIONS, m.attendance_requirement),
    precisionNote:
      m.schedule_precision === "APPROXIMATE" ? "Times are approximate" : m.schedule_precision === "TENTATIVE" ? "Tentative, not confirmed yet" : null,
    notes: m.notes,
  };
}

/** Short line for activity cards: "Tue 3:30–5:00 PM; 2nd Wed 7:00 PM". */
export function summarizeMeetings(meetings: Pick<Meeting, "recurrence_type" | "weekdays" | "month_weeks" | "start_time" | "end_time" | "sort_order">[], max = 2): string | null {
  if (meetings.length === 0) return null;
  const ordered = [...meetings].sort((a, b) => a.sort_order - b.sort_order);
  const parts = ordered.slice(0, max).map((m) => {
    if (m.recurrence_type === "VARIES") return "Varies";
    const days = inDayOrder(m.weekdays).map((d) => d.short).join("/");
    const time = m.start_time ? formatTimeRange(m.start_time, m.end_time) : "";
    if (m.recurrence_type !== "MONTHLY") return time ? `${m.recurrence_type === "BIWEEKLY" ? "Every other " : ""}${days} ${time}` : "Varies";
    if (!days) return "Monthly";
    const weeks = inWeekOrder(m.month_weeks).map((w) => w.short).join("/");
    return [weeks || "Monthly,", days, time].filter(Boolean).join(" ");
  });
  const more = ordered.length - max;
  return parts.join("; ") + (more > 0 ? ` (+${more} more)` : "");
}

/** "Sat, Feb 20 · 7:00 AM–5:00 PM" in the school's timezone. */
export function formatEventWhen(e: Pick<ActivityEvent, "starts_at" | "ends_at" | "all_day">, timeZone: string): string {
  const start = utcToZoned(e.starts_at, timeZone);
  const day = (date: string) =>
    new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${date}T00:00:00Z`),
    );
  if (e.all_day) {
    if (e.ends_at) {
      const lastDay = addDays(utcToZoned(e.ends_at, timeZone).date, -1);
      if (lastDay > start.date) return `${day(start.date)} – ${day(lastDay)} (all day)`;
    }
    return `${day(start.date)} (all day)`;
  }
  if (!e.ends_at) return `${day(start.date)} · ${formatTime(start.time)}`;
  const end = utcToZoned(e.ends_at, timeZone);
  if (end.date === start.date) return `${day(start.date)} · ${formatTimeRange(start.time, end.time)}`;
  return `${day(start.date)} ${formatTime(start.time)} – ${day(end.date)} ${formatTime(end.time)}`;
}

/** The parts of a date tile, "Feb", "20" and "Sat", and the times on that day. */
export function eventTile(e: Pick<ActivityEvent, "starts_at" | "ends_at" | "all_day">, timeZone: string) {
  const start = utcToZoned(e.starts_at, timeZone);
  const part = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  const lastDay = eventLastLocalDate(e, timeZone);
  const until = part(lastDay, { weekday: "short", month: "short", day: "numeric" });
  const end = e.ends_at ? utcToZoned(e.ends_at, timeZone) : null;
  let time = formatTime(start.time);
  if (e.all_day) time = lastDay > start.date ? `All day, through ${until}` : "All day";
  else if (end) time = lastDay > start.date ? `${formatTime(start.time)} – ${until}, ${formatTime(end.time)}` : formatTimeRange(start.time, end.time);
  return {
    date: start.date,
    month: part(start.date, { month: "short" }),
    day: part(start.date, { day: "numeric" }),
    weekday: part(start.date, { weekday: "short" }),
    full: part(start.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" }),
    time,
  };
}

/** Local date of an event's start in the school's timezone. */
export function eventLocalDate(e: Pick<ActivityEvent, "starts_at">, timeZone: string): string {
  return utcToZoned(e.starts_at, timeZone).date;
}

/**
 * Last local date an event occupies. All-day events end at the following midnight, so their last
 * day is the day before `ends_at`.
 */
export function eventLastLocalDate(e: Pick<ActivityEvent, "starts_at" | "ends_at" | "all_day">, timeZone: string): string {
  if (!e.ends_at) return eventLocalDate(e, timeZone);
  const end = utcToZoned(e.ends_at, timeZone);
  const last = e.all_day || end.time === "00:00" ? addDays(end.date, -1) : end.date;
  const start = eventLocalDate(e, timeZone);
  return last < start ? start : last;
}

/** Events still happening or ahead of `today` (school-local date), in start order. */
export function upcomingEvents<T extends Pick<ActivityEvent, "starts_at" | "ends_at" | "all_day">>(events: T[], timeZone: string, today: string): T[] {
  return events.filter((e) => eventLastLocalDate(e, timeZone) >= today);
}
