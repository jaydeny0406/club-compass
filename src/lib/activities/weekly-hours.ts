// Hours per week, worked out from the meeting times so nobody has to add them up. When the schedule
// changes during the year, students see the range from the lightest to the busiest weeks.
import { addDays } from "@/lib/dates/zoned";
import type { Season } from "./catalog";
import { NOT_PROVIDED } from "./format";
import type { Meeting } from "./schedule";

type MeetingTimes = Pick<Meeting, "recurrence_type" | "weekdays" | "month_weeks" | "start_time" | "end_time" | "start_date" | "end_date" | "season">;
type SchoolYear = { startDate: string; endDate: string };
/** From the first day up to, not including, the last. */
type Period = { from: string; to: string };

export type WeeklyHours = {
  /** Rounded to half hours. The same number twice when the schedule never changes. */
  min: number;
  max: number;
  /** Some meetings can't be counted, because they vary or have no end time. */
  partial: boolean;
};

/** Two meeting times that start a week or two apart shouldn't make a range. */
const LIGHT_WEEKS_MIN_DAYS = 28;

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const daysIn = ({ from, to }: Period) => (Date.parse(to) - Date.parse(from)) / 86_400_000;
const toHalfHours = (minutes: number) => Math.max(0.5, Math.round(minutes / 30) / 2);

/** Average minutes per week while the meeting is running, or null when it can't be worked out. */
function minutesPerWeek(m: MeetingTimes): number | null {
  if (!m.start_time || !m.end_time || m.weekdays.length === 0) return null;
  const length = minutesOf(m.end_time) - minutesOf(m.start_time);
  switch (m.recurrence_type) {
    case "WEEKLY":
      return m.weekdays.length * length;
    case "BIWEEKLY":
      return (m.weekdays.length * length) / 2;
    case "MONTHLY":
      // Without a chosen week it is once a month, whichever of the days that is.
      return (Math.max(1, m.month_weeks.length * m.weekdays.length) * length * 12) / 52;
    case "VARIES":
      return null;
  }
}

function seasonPeriod(season: Exclude<Season, "YEAR_ROUND">, year: SchoolYear): Period {
  const fall = Number(year.startDate.slice(0, 4));
  switch (season) {
    case "FALL":
      return { from: year.startDate, to: `${fall}-12-01` };
    case "WINTER":
      return { from: `${fall}-12-01`, to: `${fall + 1}-03-01` };
    case "SPRING":
      return { from: `${fall + 1}-03-01`, to: `${fall + 1}-06-01` };
    case "SUMMER":
      return { from: `${fall + 1}-06-01`, to: `${fall + 1}-08-01` };
  }
}

/** The form starts with the school year's dates, so the season only counts until someone changes them. */
function activePeriod(m: MeetingTimes, year: SchoolYear): Period {
  const ownDates = (m.start_date && m.start_date !== year.startDate) || (m.end_date && m.end_date !== year.endDate);
  if (m.season && m.season !== "YEAR_ROUND" && !ownDates) return seasonPeriod(m.season, year);
  return { from: m.start_date ?? year.startDate, to: addDays(m.end_date ?? year.endDate, 1) };
}

export function weeklyHours(meetings: MeetingTimes[], year: SchoolYear): WeeklyHours | null {
  const counted = meetings.flatMap((m) => {
    const minutes = minutesPerWeek(m);
    return minutes ? [{ minutes, ...activePeriod(m, year) }] : [];
  });

  // Every stretch of the year with the same meetings, and how many days each total lasts.
  const changes = [...new Set(counted.flatMap((m) => [m.from, m.to]))].sort();
  const days = new Map<number, number>();
  for (const [i, from] of changes.slice(0, -1).entries()) {
    const running = counted.filter((m) => m.from <= from && from < m.to);
    if (running.length === 0) continue;
    const hours = toHalfHours(running.reduce((sum, m) => sum + m.minutes, 0));
    days.set(hours, (days.get(hours) ?? 0) + daysIn({ from, to: changes[i + 1]! }));
  }
  if (days.size === 0) return null;

  const max = Math.max(...days.keys());
  const lasting = [...days].filter(([, length]) => length >= LIGHT_WEEKS_MIN_DAYS).map(([hours]) => hours);
  return { min: Math.min(max, ...lasting), max, partial: counted.length < meetings.length };
}

/** "About 1.5 hrs/week", "1.5–3.5 hrs/week", or "Varies". */
export function formatWeeklyHours(meetings: MeetingTimes[], year: SchoolYear): string {
  const hours = weeklyHours(meetings, year);
  if (!hours) return meetings.some((m) => m.recurrence_type === "VARIES") ? "Varies" : NOT_PROVIDED;
  const { min, max, partial } = hours;
  const unit = max === 1 ? "hr/week" : "hrs/week";
  if (partial) return `At least ${min < max ? `${min}–${max}` : max} ${unit}`;
  if (max < 1) return "Under 1 hr/week";
  if (min === max) return `About ${max} ${unit}`;
  return min < 1 ? `Up to ${max} ${unit}` : `${min}–${max} ${unit}`;
}
