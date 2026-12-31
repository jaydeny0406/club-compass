// Where everything goes in one day of the week grid. Positions are minutes after midnight.
import type { CalendarDay, CalendarItem } from "./items";
import { groupOverlaps, type Overlap } from "./overlaps";
import { overlapLabel } from "./words";

type Range = { start: number; end: number };

const DAY = 24 * 60;
/** One line of text needs this much room, also for something that takes five minutes. */
export const LINE = 25;
/** An event, and the parts of it that overlap with something. */
export type Block = { item: CalendarItem; column: number; columns: number; sure: Range[]; possible: Range[] };
/** The red label of everything that overlaps side by side. */
export type OverlapLabel = { start: number; text: string; time: string | null; sure: boolean };
export type DayLayout = { blocks: Block[]; labels: OverlapLabel[] };

const drawnEnd = (item: CalendarItem) => Math.max(item.end, item.start + LINE);
const touches = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

/** Things at the same time go together. Each cluster is divided into columns on its own. */
function clustersOf(items: CalendarItem[]): CalendarItem[][] {
  const clusters: CalendarItem[][] = [];
  let end = -1;
  for (const item of items) {
    if (item.start >= end) clusters.push([]);
    clusters.at(-1)!.push(item);
    end = Math.max(end, drawnEnd(item));
  }
  return clusters;
}

function columnsOf(cluster: CalendarItem[]): number[] {
  const ends: number[] = [];
  return cluster.map((item) => {
    const free = ends.findIndex((end) => end <= item.start);
    const column = free < 0 ? ends.length : free;
    ends[column] = drawnEnd(item);
    return column;
  });
}

/** Parts that touch become one, so nothing is striped twice. */
function joinRanges(ranges: Range[]): Range[] {
  const joined: Range[] = [];
  for (const { start, end } of [...ranges].sort((a, b) => a.start - b.start)) {
    const last = joined.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else joined.push({ start, end });
  }
  return joined;
}

/** On top of the events, unless something else is there. */
function placeLabel(cluster: CalendarItem[], taken: Range[]): number {
  const top = cluster[0]!.start;
  const bottom = Math.max(...cluster.map(drawnEnd));
  const isFree = (start: number) => start >= 0 && start + LINE <= DAY && !taken.some((t) => touches(t, { start, end: start + LINE }));
  return [top - LINE, bottom].find(isFree) ?? top - LINE;
}

export function layOutDay(day: CalendarDay, overlaps: Overlap[]): DayLayout {
  const clusters = clustersOf(day.items);
  const taken: Range[] = day.items.map((i) => ({ start: i.start, end: drawnEnd(i) }));
  const labels = clusters.flatMap((cluster) => {
    const groups = groupOverlaps(overlaps.filter((o) => cluster.includes(o.a) || cluster.includes(o.b)));
    if (groups.length === 0) return [];
    const start = placeLabel(cluster, taken);
    taken.push({ start, end: start + LINE });
    return [{ start, ...overlapLabel(groups) }];
  });
  const blocks = clusters.flatMap((cluster) => {
    const columns = columnsOf(cluster);
    return cluster.map((item, i) => {
      const parts = (sure: boolean) => joinRanges(overlaps.filter((o) => o.sure === sure && (o.a === item || o.b === item)).map(({ start, end }) => ({ start, end })));
      return { item, column: columns[i]!, columns: Math.max(...columns) + 1, sure: parts(true), possible: parts(false) };
    });
  });
  return { blocks, labels };
}

/** The hours the grid shows: 6 AM to 10 PM, and more when something is earlier or later. */
export function visibleHours(days: CalendarDay[], layouts: DayLayout[]): { from: number; to: number } {
  const all: Range[] = [
    ...days.flatMap((d) => [...d.items, ...(d.school ? [d.school] : [])]).map((i) => ({ start: i.start, end: drawnEnd(i) })),
    ...layouts.flatMap((l) => l.labels).map(({ start }) => ({ start, end: start + LINE })),
  ];
  const from = Math.min(6 * 60, ...all.map((r) => r.start));
  const to = Math.max(22 * 60, ...all.map((r) => r.end));
  return { from: Math.max(0, Math.floor(from / 60)), to: Math.min(24, Math.ceil(to / 60)) };
}
