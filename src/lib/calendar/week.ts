// The calendar's weeks, from Sunday to Saturday. Dates are plain "YYYY-MM-DD" days at the school.
import { addDays, formatPlainDate, isValidDateString } from "@/lib/dates/zoned";

/** Days outside of this are typing mistakes. The database has the same limits. */
export const FIRST_DAY = "2020-01-01";
export const LAST_DAY = "2099-12-31";
export const isCalendarDay = (value: string) => isValidDateString(value) && value >= FIRST_DAY && value <= LAST_DAY;

/** 1 = Monday to 7 = Sunday, like the meeting times of the clubs. */
export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

/** The Sunday that starts the week of a day. */
export const weekStart = (date: string): string => addDays(date, -(weekdayOf(date) % 7));

export const weekDays = (sunday: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(sunday, i));

/** The week in the page's address (?week=2027-01-20): the one with that day, or else the current one. */
export const weekFromAddress = (value: string | null | undefined, today: string): string =>
  weekStart(value && isCalendarDay(value) ? value : today);

/** "Jan 18, 2027", "Jan 17–23, 2027", "Jan 31 – Feb 6, 2027" or "Dec 27, 2026 – Jan 2, 2027" */
export function formatDays(from: string, to: string): string {
  if (from === to) return formatPlainDate(from, true);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${formatPlainDate(from)}–${Number(to.slice(8))}, ${to.slice(0, 4)}`;
  return `${formatPlainDate(from, from.slice(0, 4) !== to.slice(0, 4))} – ${formatPlainDate(to, true)}`;
}
export const formatWeek = (sunday: string): string => formatDays(sunday, addDays(sunday, 6));

const LONG_DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
/** "Wednesday, Jan 20" */
export const formatDay = (date: string): string => LONG_DAY.format(new Date(`${date}T00:00:00Z`));
