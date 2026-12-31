import clsx from "clsx";
import { Icon } from "@/components/ui/icon";
import type { CalendarDay, CalendarItem } from "@/lib/calendar/items";
import { kindColors, kindLabel } from "@/lib/calendar/kinds";
import type { Overlap } from "@/lib/calendar/overlaps";
import { formatDay } from "@/lib/calendar/week";
import { dayOffText, doubtMark, formatRange, itemTime, keepTogether } from "@/lib/calendar/words";
import { OverlapText } from "./overlap-text";

type Props = { days: CalendarDay[]; overlaps: Overlap[][]; today: string; onOpen: (item: CalendarItem) => void };

const dayId = (date: string) => `list-${date}`;
/** A day can be far down the list. Where the list isn't shown, this does nothing. */
export const scrollToDay = (date: string, block: "start" | "nearest") => document.getElementById(dayId(date))?.scrollIntoView({ block });

/** The week as a list, day by day, on phones and tablets. */
export function WeekList({ days, overlaps, today, onOpen }: Props) {
  return (
    <div className="space-y-5 lg:hidden">
      {days.map((day, i) => {
        const items = [...day.allDay, ...day.items, ...(day.school ? [day.school] : [])].sort((a, b) => a.start - b.start);
        return (
          <section key={day.date} id={dayId(day.date)} aria-labelledby={`${dayId(day.date)}-name`} className="scroll-mt-4 space-y-2">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h2 id={`${dayId(day.date)}-name`} className="text-lg font-bold">
                {formatDay(day.date)}
              </h2>
              {day.date === today ? <span className="rounded-full bg-brand px-2.5 text-[0.8125rem] leading-5 font-semibold text-white">Today</span> : null}
              {day.off ? <span className="text-sm font-medium text-ink-muted">{dayOffText(day)}</span> : null}
            </div>
            {items.map((item) =>
              item.source.type === "SCHOOL" ? (
                <div key={item.key} className="grid grid-cols-[5rem_1fr] gap-3 rounded-[0.625rem] border border-l-5 border-school-line border-l-slate-400 bg-school px-3 py-2.5 leading-snug">
                  <span className="pt-0.5 text-sm text-ink/80">{keepTogether(formatRange(item.start, item.end))}</span>
                  <span className="font-semibold">School</span>
                </div>
              ) : (
                <Row key={item.key} item={item} overlaps={overlaps[i]!.filter((o) => o.a === item || o.b === item)} onOpen={onOpen} />
              ),
            )}
            {items.length === 0 ? <p className="text-sm text-ink-muted">Nothing planned</p> : null}
          </section>
        );
      })}
    </div>
  );
}

function Row({ item, overlaps, onOpen }: { item: CalendarItem; overlaps: Overlap[]; onOpen: (item: CalendarItem) => void }) {
  const mark = item.cancelled ? "cancelled" : doubtMark(item);
  const sure = overlaps.some((o) => o.sure);
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      style={kindColors(item.kind)}
      className={clsx(
        "grid w-full grid-cols-[5rem_1fr] gap-3 rounded-[0.625rem] px-3 py-2.5 text-left leading-snug",
        overlaps.length > 0 ? clsx("border-2 border-l-6 border-danger bg-danger-tint", !sure && "border-dashed") : "border border-l-5 border-line border-l-(--kind) bg-surface",
      )}
    >
      <span className="pt-0.5 text-sm text-ink/80">{keepTogether(itemTime(item))}</span>
      <span className="min-w-0 space-y-0.5">
        <span className="block font-semibold break-words">
          {item.source.type === "CLUB" ? <Icon name="star" filled className="mr-1.5 inline size-[0.95em] align-[-0.1em] text-(--kind)" /> : null}
          <span className={clsx(item.cancelled && "line-through")}>{item.title}</span>
          {mark ? <span className="ml-2 rounded-full border border-dashed border-ink-muted px-2 text-[0.8125rem] font-medium whitespace-nowrap text-ink-muted">{mark}</span> : null}
        </span>
        <span className="block text-sm text-ink-muted">{[kindLabel(item.kind), item.place].filter(Boolean).join(" · ")}</span>
        {overlaps.map((o) => (
          <span
            key={`${o.a.key}${o.b.key}`}
            className={clsx("mt-1 flex w-fit items-start gap-1.5 rounded-md px-2 py-0.5 text-[0.8125rem] font-semibold", o.sure ? "bg-danger text-white" : "border border-dashed border-danger bg-surface text-danger")}
          >
            <Icon name="warning" className="mt-px" />
            <OverlapText item={item} overlap={o} />
          </span>
        ))}
      </span>
    </button>
  );
}
