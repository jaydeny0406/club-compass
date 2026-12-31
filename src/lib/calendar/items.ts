// What is on someone's calendar in one week: their own events, the regular meetings and dated events
// of their clubs, school, and days off. The browser works this out for every week it shows, so going
// to another week needs no loading.
import { uncheckedSource } from "@/lib/activities/page-check";
import type { ActivityRecord } from "@/lib/activities/records";
import { eventLastLocalDate, formatEventWhen, type ActivityEvent, type AttendanceRequirement, type Meeting } from "@/lib/activities/schedule";
import { activePeriod, type SchoolYear } from "@/lib/activities/weekly-hours";
import { minutesOf } from "@/lib/dates/time-step";
import { addDays, utcToZoned } from "@/lib/dates/zoned";
import type { EventKind } from "./kinds";
import { weekDays, weekdayOf } from "./week";

const DAY = 24 * 60;
/** How long something without an end time is drawn. */
const UNKNOWN_LENGTH = 60;

/** An event someone entered. Times are "HH:MM"; an end at "00:00" is midnight at the end of the day. */
export type OwnEvent = {
  id: string;
  title: string;
  kind: EventKind;
  start: string;
  end: string;
  /** The day, or the first day when it repeats. */
  date: string;
  /** Empty when it happens once. */
  weekdays: number[];
  /** The last day when it repeats. */
  until: string | null;
  /** Days taken out of an event that repeats. */
  skipped: string[];
  location: string | null;
};

export type ClubMeeting = Pick<
  Meeting,
  | "id" | "title" | "recurrence_type" | "weekdays" | "month_weeks" | "start_time" | "end_time" | "start_date" | "end_date" | "season"
  | "location" | "attendance_requirement" | "schedule_precision"
>;

/** A club's dated event, in the school's own days and minutes. */
export type ClubEvent = Pick<ActivityEvent, "id" | "title" | "location" | "event_status" | "attendance_requirement"> & {
  firstDay: string;
  start: number;
  lastDay: string;
  end: number | null;
  /** Also for events of a day and longer, such as a camp. */
  allDay: boolean;
  /** From when to when, for an event on more than one day. */
  span: string | null;
  /** "Applications due" takes no time, so it can't overlap. */
  deadline: boolean;
};

/**
 * `page` is the address of its page, after "/s/nnhs/". `runs`: this person is one of its teachers.
 * `lastYear`: its meetings are still the ones from last school year, and nobody has checked them.
 */
export type CalendarClub = { id: string; name: string; page: string; runs: boolean; lastYear: boolean; meetings: ClubMeeting[]; events: ClubEvent[] };
export type SchoolHours = { weekday: number; start: string; end: string };
export type DayOff = { id: string; name: string; from: string; to: string };

export type CalendarData = { year: SchoolYear | null; events: OwnEvent[]; clubs: CalendarClub[]; schoolHours: SchoolHours[]; daysOff: DayOff[] };

/** Why a time isn't certain. An overlap with it is only a possible one. */
export type Doubt = "LAST_YEAR" | "WEEK" | "APPROXIMATE" | "TENTATIVE" | "NO_END";

export type CalendarItem = {
  /** Unique within a week. */
  key: string;
  day: string;
  /** Minutes after midnight. */
  start: number;
  end: number;
  allDay: boolean;
  title: string;
  /** What the club does then, when its page says so ("Team practice"), or all the days of an event. */
  detail: string | null;
  place: string | null;
  kind: EventKind;
  doubts: Doubt[];
  cancelled: boolean;
  deadline: boolean;
  attendance: AttendanceRequirement | null;
  /** `edit`: where its teacher changes it, for a teacher of the club. */
  source: { type: "OWN"; id: string } | { type: "CLUB"; id: string; page: string; edit: string | null } | { type: "SCHOOL" };
};

export type CalendarDay = {
  date: string;
  /** "MLK Day" when there is no school. */
  off: string | null;
  school: CalendarItem | null;
  allDay: CalendarItem[];
  /** Everything with a time, in order. */
  items: CalendarItem[];
};

// ------------------------------------------------------------------------------------------------
// Clubs
// ------------------------------------------------------------------------------------------------
export function toCalendarClub(record: ActivityRecord, timeZone: string, runs = false): CalendarClub {
  const { id, slug, name } = record.activity;
  return {
    id,
    name,
    // Students can't open a page that isn't published. Its teachers have the preview.
    page: record.profile.status === "PUBLISHED" ? `activities/${slug}` : `staff/activities/${id}/preview`,
    runs,
    lastYear: uncheckedSource(record.profile) === "LAST_YEAR",
    meetings: record.meetings.map((m) => ({
      id: m.id, title: m.title, recurrence_type: m.recurrence_type, weekdays: m.weekdays, month_weeks: m.month_weeks, start_time: m.start_time,
      end_time: m.end_time, start_date: m.start_date, end_date: m.end_date, season: m.season, location: m.location,
      attendance_requirement: m.attendance_requirement, schedule_precision: m.schedule_precision,
    })),
    events: record.events.filter((e) => e.show_on_calendar).map((e) => toClubEvent(e, timeZone)),
  };
}

function toClubEvent(e: ActivityEvent, timeZone: string): ClubEvent {
  const first = utcToZoned(e.starts_at, timeZone);
  const last = e.ends_at ? utcToZoned(e.ends_at, timeZone) : null;
  const lastDay = eventLastLocalDate(e, timeZone);
  return {
    id: e.id, title: e.title, location: e.location, event_status: e.event_status, attendance_requirement: e.attendance_requirement,
    firstDay: first.date,
    start: minutesOf(first.time),
    lastDay,
    // Ending at midnight is the end of the day before.
    end: last ? minutesOf(last.time) || DAY : null,
    allDay: e.all_day || (e.ends_at !== null && Date.parse(e.ends_at) - Date.parse(e.starts_at) >= DAY * 60_000),
    span: lastDay > first.date ? formatEventWhen(e, timeZone) : null,
    deadline: e.event_type === "APPLICATION_DEADLINE",
  };
}

/** Without fixed days and a start time there is nothing to draw. */
function hasFixedTime(m: ClubMeeting): boolean {
  if (m.recurrence_type === "VARIES" || m.weekdays.length === 0 || !m.start_time) return false;
  return m.recurrence_type !== "MONTHLY" || m.month_weeks.length > 0;
}

/** Clubs that can't be drawn at all, or only some of their meetings ("partly"). */
export function missingFromCalendar(clubs: CalendarClub[]): { page: string; name: string; partly: boolean }[] {
  return clubs.flatMap((club) => {
    const drawn = club.meetings.filter(hasFixedTime).length;
    if (drawn > 0 && drawn === club.meetings.length) return [];
    return [{ page: club.page, name: club.name, partly: drawn + club.events.length > 0 }];
  });
}

/**
 * The first meeting of a club that meets every other week. The form fills in the start of the school
 * year by itself, so that date says nothing about which weeks they are.
 */
function firstMeeting(m: ClubMeeting, year: SchoolYear): string | null {
  if (!m.start_date || m.start_date === year.startDate) return null;
  return firstDayFrom(m.start_date, m.weekdays);
}

const monday = (date: string) => addDays(date, 1 - weekdayOf(date));
const weeksBetween = (a: string, b: string) => Math.round((Date.parse(monday(b)) - Date.parse(monday(a))) / (7 * 86_400_000));

function isInMonthWeek(date: string, weeks: number[]): boolean {
  const isLast = addDays(date, 7).slice(0, 7) !== date.slice(0, 7);
  return weeks.includes(Math.ceil(Number(date.slice(8)) / 7)) || (isLast && weeks.includes(-1));
}

function meetsOn(m: ClubMeeting, date: string, year: SchoolYear): boolean {
  const { from, to } = activePeriod(m, year);
  if (!hasFixedTime(m) || date < from || date >= to || !m.weekdays.includes(weekdayOf(date))) return false;
  if (m.recurrence_type === "MONTHLY") return isInMonthWeek(date, m.month_weeks);
  const first = m.recurrence_type === "BIWEEKLY" ? firstMeeting(m, year) : null;
  return !first || weeksBetween(first, date) % 2 === 0;
}

/** Step 3 of the form has the meeting times, and step 4 the events. */
const clubSource = (club: CalendarClub, step: 3 | 4): CalendarItem["source"] => ({
  type: "CLUB", id: club.id, page: club.page, edit: club.runs ? `staff/activities/${club.id}/edit?step=${step}` : null,
});

function meetingItem(club: CalendarClub, m: ClubMeeting, date: string, year: SchoolYear): CalendarItem {
  const start = minutesOf(m.start_time!);
  const doubts: Doubt[] = club.lastYear ? ["LAST_YEAR"] : [];
  if (m.recurrence_type === "BIWEEKLY" && !firstMeeting(m, year)) doubts.push("WEEK");
  if (m.schedule_precision !== "EXACT") doubts.push(m.schedule_precision);
  if (!m.end_time) doubts.push("NO_END");
  return {
    key: `${m.id}:${date}`, day: date, start, end: m.end_time ? minutesOf(m.end_time) : Math.min(start + UNKNOWN_LENGTH, DAY), allDay: false,
    title: club.name, detail: m.title, place: m.location, kind: "CLUB", doubts, cancelled: false, deadline: false,
    attendance: m.attendance_requirement, source: clubSource(club, 3),
  };
}

function clubEventItem(club: CalendarClub, e: ClubEvent, date: string): CalendarItem {
  const start = date === e.firstDay ? e.start : 0;
  const unknownEnd = e.deadline ? start : Math.min(start + UNKNOWN_LENGTH, DAY);
  const end = date === e.lastDay ? (e.end ?? unknownEnd) : DAY;
  const doubts: Doubt[] = [];
  if (e.event_status === "TENTATIVE") doubts.push("TENTATIVE");
  if (!e.allDay && e.end === null && !e.deadline) doubts.push("NO_END");
  const named = e.title.toLowerCase().includes(club.name.toLowerCase());
  return {
    key: `${e.id}:${date}`, day: date, start: e.allDay ? 0 : start, end: e.allDay ? DAY : end, allDay: e.allDay,
    title: named ? e.title : `${club.name}: ${e.title}`, detail: e.span, place: e.location, kind: "CLUB", doubts,
    cancelled: e.event_status === "CANCELLED", deadline: e.deadline, attendance: e.attendance_requirement,
    source: clubSource(club, 4),
  };
}

// ------------------------------------------------------------------------------------------------
// Someone's own events
// ------------------------------------------------------------------------------------------------
/** The first of these weekdays on or after a day, without the days that were taken out. */
export function firstDayFrom(date: string, weekdays: number[], skipped: string[] = []): string {
  // Each of those moves it by a week at most.
  for (let i = 0; i < 7 * (skipped.length + 1); i++) {
    const day = addDays(date, i);
    if (weekdays.includes(weekdayOf(day)) && !skipped.includes(day)) return day;
  }
  return date;
}

/** The days that stay out when an event is saved again. Someone who picks one of them as its first day wants it on that day. */
export const stillSkipped = (skipped: string[], firstDay: string, before: string): string[] =>
  firstDay === before ? skipped : skipped.filter((day) => day !== firstDay);

export function isOnDay(e: Pick<OwnEvent, "date" | "weekdays" | "until" | "skipped">, date: string): boolean {
  if (e.weekdays.length === 0) return e.date === date;
  return e.weekdays.includes(weekdayOf(date)) && date >= e.date && (!e.until || date <= e.until) && !e.skipped.includes(date);
}

function ownItem(e: OwnEvent, date: string): CalendarItem {
  return {
    key: `${e.id}:${date}`, day: date, start: minutesOf(e.start), end: minutesOf(e.end) || DAY, allDay: false, title: e.title, detail: null,
    place: e.location, kind: e.kind, doubts: [], cancelled: false, deadline: false, attendance: null, source: { type: "OWN", id: e.id },
  };
}

// ------------------------------------------------------------------------------------------------
// The week
// ------------------------------------------------------------------------------------------------
function schoolItem(date: string, { schoolHours, year }: CalendarData): CalendarItem | null {
  const hours = schoolHours.find((h) => h.weekday === weekdayOf(date));
  if (!hours || !year || date < year.startDate || date > year.endDate) return null;
  return {
    key: `school:${date}`, day: date, start: minutesOf(hours.start), end: minutesOf(hours.end), allDay: false, title: "School", detail: null,
    place: null, kind: "OTHER", doubts: [], cancelled: false, deadline: false, attendance: null, source: { type: "SCHOOL" },
  };
}

function buildDay(date: string, data: CalendarData): CalendarDay {
  const { year, clubs } = data;
  const off = data.daysOff.filter((d) => d.from <= date && date <= d.to).map((d) => d.name).join(", ") || null;
  const items = [
    ...data.events.filter((e) => isOnDay(e, date)).map((e) => ownItem(e, date)),
    // Clubs take the day off too. An event with its own date, such as a tournament, still happens.
    ...(year && !off ? clubs.flatMap((c) => c.meetings.filter((m) => meetsOn(m, date, year)).map((m) => meetingItem(c, m, date, year))) : []),
    ...clubs.flatMap((c) => c.events.filter((e) => e.firstDay <= date && date <= e.lastDay).map((e) => clubEventItem(c, e, date))),
  ].sort((a, b) => a.start - b.start || a.end - b.end || a.title.localeCompare(b.title));
  return { date, off, school: off ? null : schoolItem(date, data), allDay: items.filter((i) => i.allDay), items: items.filter((i) => !i.allDay) };
}

export const buildWeek = (sunday: string, data: CalendarData): CalendarDay[] => weekDays(sunday).map((date) => buildDay(date, data));
