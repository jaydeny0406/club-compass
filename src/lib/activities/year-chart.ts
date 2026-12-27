// "The school year at a glance": how many hours a week the club takes during the year, and when its
// coming events are. Everything is a share of the drawing's width, so it fits any screen.
import { addDays } from "@/lib/dates/zoned";
import { yearStretches, type MeetingTimes, type SchoolYear } from "./weekly-hours";

export type ChartEvent = { id: string; title: string; date: string };
export type ChartBar = { from: string; lastDay: string; hours: number; busiest: boolean; left: number; width: number; height: number };
/** Where an event's name goes: which line from the top, and on which side of its pin. */
export type LabelPlace = { row: number; side: "left" | "right" };
export type ChartPin = ChartEvent & { left: number; bottom: number; wide: LabelPlace | null; narrow: LabelPlace | null };
export type YearChart = {
  /** "2026-09", one per column. */
  months: string[];
  bars: ChartBar[];
  pins: ChartPin[];
  barsHeight: number;
  /** How many lines of names the pins need. */
  rows: { wide: number; narrow: number };
};

/** Heights in pixels: the busiest bar, a year that is the same throughout, and room for one line of text. */
const TALLEST = 135;
const EVEN = 72;
const LOWEST = 34;

/** The drawing is laid out twice; which one shows depends on its width (see components/activity/year-chart.tsx). */
const WIDE = { width: 640, letter: 7.4, longest: 230 };
const NARROW = { width: 248, letter: 6.9, longest: 150 };
export const LONGEST_NAME = { wide: WIDE.longest, narrow: NARROW.longest };
/** A long name may be cut to this, when there is no room for all of it. */
const SHORTEST_CUT = 90;
const MAX_ROWS = 4;
const SPACE = 10;

const pad = (n: number) => String(n).padStart(2, "0");

function monthsFrom(first: string, last: string): string[] {
  const months: string[] = [];
  let [year, month] = first.split("-").map(Number) as [number, number];
  while (months.length < 12) {
    months.push(`${year}-${pad(month)}`);
    if (months.at(-1)! >= last) break;
    month += 1;
    if (month > 12) [year, month] = [year + 1, 1];
  }
  return months;
}

/** Share of the width where a day begins. Every month is one equal column. */
function position(date: string, months: string[]): number {
  if (date < `${months[0]}-01`) return 0;
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const column = months.indexOf(date.slice(0, 7));
  if (column < 0) return 1;
  return (column + (day - 1) / new Date(Date.UTC(year, month, 0)).getUTCDate()) / months.length;
}

/** Gives every event's name a spot where it touches no other name and no other pin; null when there is none. */
function placeNames(pins: { left: number; title: string }[], size: typeof WIDE): (LabelPlace | null)[] {
  const taken: { row: number; x: number; from: number; to: number }[] = [];
  const places: (LabelPlace | null)[] = pins.map(() => null);
  // Names point back to the left, so the latest event takes the top line and earlier ones go below it.
  for (let i = pins.length - 1; i >= 0; i -= 1) {
    const { left, title } = pins[i]!;
    const x = left * size.width;
    const length = Math.min(size.longest, title.length * size.letter) + SPACE;
    const spot = (side: LabelPlace["side"], room: number) => ({ side, room, from: side === "left" ? x - room : x, to: side === "left" ? x : x + room });
    const whole = [spot("left", length), spot("right", length)].filter((s) => s.from >= 0 && s.to <= size.width);
    const cut = [spot("left", Math.min(length, x)), spot("right", Math.min(length, size.width - x))].filter((s) => s.room < length && s.room >= SHORTEST_CUT);
    const rows = Array.from({ length: MAX_ROWS }, (_, row) => row);
    const place = [whole, cut]
      .flatMap((spots) => rows.flatMap((row) => spots.map((s) => ({ ...s, row }))))
      .find(({ row, from, to }) =>
        taken.every((t) => {
          if (t.row === row) return to + SPACE <= t.from || t.to + SPACE <= from;
          // A pin runs down from its own name, past every line below it.
          return t.row < row ? t.x < from - SPACE || t.x > to + SPACE : x < t.from - SPACE || x > t.to + SPACE;
        }),
      );
    if (place) {
      taken.push({ x, ...place });
      places[i] = { row: place.row, side: place.side };
    }
  }
  return places;
}

/** Null when no hours are known: a drawing with only events would repeat the list above it. */
export function buildYearChart(meetings: MeetingTimes[], events: ChartEvent[], year: SchoolYear): YearChart | null {
  const found = yearStretches(meetings, year);
  if (found.length === 0) return null;

  // September to May, plus the summer months in which something of the club's own happens. Meeting
  // "all school year" is no reason to add August.
  const fall = Number(year.startDate.slice(0, 4));
  const inYear = events.filter((e) => e.date >= year.startDate && e.date <= `${fall + 1}-07-31`);
  const ownDays = found
    .flatMap((s) => [s.from, addDays(s.to, -1)])
    .filter((day) => day > year.startDate && day !== year.endDate)
    .concat(inYear.map((e) => e.date))
    .map((day) => day.slice(0, 7))
    .concat(`${fall}-09`, `${fall + 1}-05`)
    .sort();
  const months = monthsFrom(ownDays[0]!, ownDays.at(-1)!);

  const max = Math.max(...found.map((s) => s.hours));
  const even = found.every((s) => s.hours === max);
  const barsHeight = even ? EVEN : TALLEST;
  const bars = found
    .map((s) => {
      const left = position(s.from, months);
      return {
        from: s.from,
        lastDay: addDays(s.to, -1),
        hours: s.hours,
        busiest: s.hours === max,
        left,
        width: position(s.to, months) - left,
        height: even ? EVEN : Math.max(LOWEST, Math.round((TALLEST * s.hours) / max)),
      };
    })
    .filter((b) => b.width > 0);

  const spots = [...inYear].sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ ...e, left: position(e.date, months) }));
  const [wide, narrow] = [placeNames(spots, WIDE), placeNames(spots, NARROW)];
  const pins = spots.map((e, i) => ({
    ...e,
    // On top of the bar of that day.
    bottom: bars.find((b) => b.from <= e.date && e.date <= b.lastDay)?.height ?? 0,
    wide: wide[i]!,
    narrow: narrow[i]!,
  }));
  const rowsOf = (places: (LabelPlace | null)[]) => Math.max(0, ...places.map((p) => (p ? p.row + 1 : 0)));
  return { months, bars, pins, barsHeight, rows: { wide: rowsOf(wide), narrow: rowsOf(narrow) } };
}
