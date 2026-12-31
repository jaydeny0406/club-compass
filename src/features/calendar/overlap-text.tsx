import type { CalendarItem } from "@/lib/calendar/items";
import type { Overlap } from "@/lib/calendar/overlaps";
import { overlapWith } from "@/lib/calendar/words";

/** "Overlaps with Work, 5:00–5:30 PM". Where that is too long for one line, the time stays in one piece. */
export function OverlapText({ item, overlap }: { item: CalendarItem; overlap: Overlap }) {
  const [what, time] = overlapWith(item, overlap);
  return (
    <span className="min-w-0 break-words">
      {what}
      {time ? (
        <>
          , <span className="whitespace-nowrap">{time}</span>
        </>
      ) : null}
    </span>
  );
}
