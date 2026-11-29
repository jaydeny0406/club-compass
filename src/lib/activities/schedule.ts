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
  { value: "VARIES", label: "It varies", description: "No regular pattern. Explain in the notes." },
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

export type MeetingDescription = {
  title: string;
  when: string;
  recurrence: string;
  dates: string | null;
  location: string | null;
  attendance: string;
  precisionNote: string | null;
  notes: string | null;
};

export function describeMeeting(m: Pick<Meeting, "title" | "recurrence_type" | "weekdays" | "start_time" | "end_time" | "start_date" | "end_date" | "season" | "location" | "attendance_requirement" | "schedule_precision" | "notes">): MeetingDescription {
  const varies = m.recurrence_type === "VARIES";
  const when = varies
    ? "Schedule varies"
    : `${formatWeekdays(m.weekdays)} · ${m.start_time ? formatTimeRange(m.start_time, m.end_time) : "time not set"}`;
  let dates: string | null = null;
  if (m.start_date && m.end_date) dates = `${formatPlainDate(m.start_date)} – ${formatPlainDate(m.end_date, true)}`;
  else if (m.start_date) dates = `Starting ${formatPlainDate(m.start_date, true)}`;
  else if (m.end_date) dates = `Until ${formatPlainDate(m.end_date, true)}`;
  if (m.season) dates = dates ? `${seasonLabel(m.season)} · ${dates}` : seasonLabel(m.season);

  return {
    title: m.title ?? "Meeting",
    when,
    recurrence: labelOf(RECURRENCE_OPTIONS, m.recurrence_type),
    dates,
    location: m.location,
    attendance: labelOf(ATTENDANCE_OPTIONS, m.attendance_requirement),
    precisionNote:
      m.schedule_precision === "APPROXIMATE" ? "Times are approximate" : m.schedule_precision === "TENTATIVE" ? "Tentative, not confirmed yet" : null,
    notes: m.notes,
  };
}

/** Short line for activity cards: "Tue 3:30–5:00 PM; Thu 3:30–5:30 PM". */
export function summarizeMeetings(meetings: Pick<Meeting, "recurrence_type" | "weekdays" | "start_time" | "end_time" | "sort_order">[], max = 2): string | null {
  if (meetings.length === 0) return null;
  const ordered = [...meetings].sort((a, b) => a.sort_order - b.sort_order);
  const parts = ordered.slice(0, max).map((m) =>
    m.recurrence_type === "VARIES" || !m.start_time
      ? "Varies"
      : `${[...m.weekdays].sort((a, b) => a - b).map((d) => WEEKDAYS.find((w) => w.value === d)?.short).join("/")} ${formatTimeRange(m.start_time, m.end_time)}`,
  );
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
