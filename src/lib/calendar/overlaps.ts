// Finds what is at the same time. The calendar warns about it and never blocks anything.
import type { CalendarDay, CalendarItem } from "./items";

export type Overlap = {
  day: string;
  /** The one that starts first. */
  a: CalendarItem;
  b: CalendarItem;
  start: number;
  end: number;
  /** False when one of the times isn't certain: they might overlap. */
  sure: boolean;
};

function canOverlap(a: CalendarItem, b: CalendarItem): boolean {
  if (a.cancelled || b.cancelled || a.deadline || b.deadline) return false;
  // Only the student's own events can be in the way of school: clubs that meet at lunch belong to it.
  if (a.source.type === "SCHOOL" || b.source.type === "SCHOOL") return a.source.type === "OWN" || b.source.type === "OWN";
  return !(a.source.type === "CLUB" && b.source.type === "CLUB" && a.source.id === b.source.id);
}

const isSure = (item: CalendarItem) => !item.allDay && item.doubts.length === 0;

/** Every pair on this day that overlaps. When one ends as the other starts, that is no overlap. */
export function findOverlaps(day: CalendarDay): Overlap[] {
  const all = [...day.allDay, ...day.items, ...(day.school ? [day.school] : [])].sort((a, b) => a.start - b.start);
  return all.flatMap((a, i) =>
    all.slice(i + 1).flatMap((b) => {
      const start = Math.max(a.start, b.start);
      const end = Math.min(a.end, b.end);
      return start < end && canOverlap(a, b) ? [{ day: day.date, a, b, start, end, sure: isSure(a) && isSure(b) }] : [];
    }),
  );
}

export type OverlapGroup = Pick<Overlap, "day" | "start" | "end" | "sure"> & { items: CalendarItem[] };

/** Three clubs at the same time are one line in the warning, not three. */
export function groupOverlaps(overlaps: Overlap[]): OverlapGroup[] {
  let groups: OverlapGroup[] = [];
  for (const { day, a, b, start, end, sure } of overlaps) {
    const same = groups.filter((g) => g.day === day && g.sure === sure && g.start < end && start < g.end && (g.items.includes(a) || g.items.includes(b)));
    groups = groups.filter((g) => !same.includes(g));
    groups.push({
      day,
      sure,
      start: Math.min(start, ...same.map((g) => g.start)),
      end: Math.max(end, ...same.map((g) => g.end)),
      items: [...new Set([...same.flatMap((g) => g.items), a, b])].sort((x, y) => x.start - y.start),
    });
  }
  return groups.sort((x, y) => x.day.localeCompare(y.day) || x.start - y.start);
}
