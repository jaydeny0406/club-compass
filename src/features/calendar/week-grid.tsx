import clsx from "clsx";
import { Icon } from "@/components/ui/icon";
import { formatTime } from "@/lib/activities/schedule";
import type { CalendarDay, CalendarItem } from "@/lib/calendar/items";
import { kindColors } from "@/lib/calendar/kinds";
import { LINE, layOutDay, visibleHours, type Block, type OverlapLabel } from "@/lib/calendar/layout";
import type { Overlap } from "@/lib/calendar/overlaps";
import { formatDay } from "@/lib/calendar/week";
import { dayOffText, doubtMark, formatRange, itemTime, keepTogether, overlapWith } from "@/lib/calendar/words";
import { timeOf } from "@/lib/dates/time-step";

type Props = {
  days: CalendarDay[];
  /** For each of the days. */
  overlaps: Overlap[][];
  today: string;
  onOpen: (item: CalendarItem) => void;
  /** An empty spot was clicked, at this minute of the day. */
  onAdd: (date: string, minute: number) => void;
};

/** How high something is that takes this long. --hour is the height of an hour. */
const tall = (minutes: number) => `calc(var(--hour) * ${minutes / 60})`;
const PIXELS_PER_MINUTE = 47 / 60;

/** The week as in Google Calendar. Phones and tablets show WeekList: these columns would be too narrow. */
export function WeekGrid({ days, overlaps, today, onOpen, onAdd }: Props) {
  const layouts = days.map((day, i) => layOutDay(day, overlaps[i]!));
  const { from, to } = visibleHours(days, layouts);
  const height = tall((to - from) * 60);
  const top = (minute: number) => tall(minute - from * 60);
  const hasAllDay = days.some((d) => d.allDay.length > 0);

  function addAt(event: React.MouseEvent<HTMLDivElement>, date: string) {
    if (event.target !== event.currentTarget) return;
    const box = event.currentTarget.getBoundingClientRect();
    const hour = from + ((event.clientY - box.top) / box.height) * (to - from);
    onAdd(date, Math.floor(hour * 2) * 30);
  }

  return (
    <div className="hidden grid-cols-[3.875rem_repeat(7,minmax(0,1fr))] grid-rows-[auto_auto_auto] overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm [--hour:2.9375rem] lg:grid">
      <div aria-hidden="true" className="row-span-3 grid grid-rows-subgrid pr-2 text-right text-xs text-ink-muted">
        <span />
        <span className="self-center">{hasAllDay ? "All day" : ""}</span>
        <div className="relative" style={{ height }}>
          {Array.from({ length: to - from - 1 }, (_, i) => from + i + 1).map((hour) => (
            <span key={hour} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: top(hour * 60) }}>
              {formatTime(timeOf(hour * 60)).replace(":00", "")}
            </span>
          ))}
        </div>
      </div>
      {days.map((day, i) => (
        <section key={day.date} aria-labelledby={`grid-${day.date}`} className="row-span-3 grid min-w-0 grid-rows-subgrid border-l border-line">
          <DayHeading day={day} isToday={day.date === today} />
          <div className={clsx("min-w-0 space-y-0.5 border-t border-line", hasAllDay && "px-[3px] py-1")}>
            {day.allDay.map((item) => (
              <AllDayBlock key={item.key} item={item} overlaps={overlaps[i]!} onOpen={onOpen} />
            ))}
          </div>
          {/* The button "Add event" does the same for those who don't use a mouse. */}
          <div className={clsx("hour-lines relative", hasAllDay && "border-t border-line")} style={{ height }} onClick={(e) => addAt(e, day.date)}>
            {day.school ? (
              <div
                className="pointer-events-none absolute inset-x-0 border-y border-school-line bg-school px-2.5 py-2 text-[0.8125rem] leading-tight text-cat-other"
                style={{ top: top(day.school.start), height: tall(day.school.end - day.school.start) }}
              >
                <span className="block font-semibold">School</span>
                {keepTogether(formatRange(day.school.start, day.school.end))}
              </div>
            ) : null}
            {layouts[i]!.labels.map((label) => (
              <Label key={label.start} label={label} top={top(label.start)} />
            ))}
            {layouts[i]!.blocks.map((block) => (
              <EventBlock key={block.item.key} block={block} top={top(block.item.start)} overlaps={overlaps[i]!} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function DayHeading({ day, isToday }: { day: CalendarDay; isToday: boolean }) {
  return (
    <div className="px-1 pt-2.5 pb-2 text-center leading-tight">
      <h2 id={`grid-${day.date}`}>
        <span className="sr-only">
          {formatDay(day.date)}
          {isToday ? ", today" : ""}
        </span>
        <span aria-hidden="true" className={clsx("block text-[0.78125rem] font-semibold tracking-wide uppercase", isToday ? "text-brand" : "text-ink-muted")}>
          {formatDay(day.date).slice(0, 3)}
        </span>
        <span aria-hidden="true" className={clsx("mt-0.5 inline-grid size-9.5 place-items-center rounded-full text-[1.375rem] font-semibold", isToday && "bg-brand text-white")}>
          {Number(day.date.slice(8))}
        </span>
      </h2>
      {day.off ? <p className="text-xs font-semibold text-balance text-ink-muted">{dayOffText(day)}</p> : null}
    </div>
  );
}

/** Everything a screen reader needs to know: some of it doesn't fit into a small block. */
function spoken(item: CalendarItem, overlaps: Overlap[]): string {
  const about = overlaps.filter((o) => o.a === item || o.b === item).flatMap((o) => overlapWith(item, o));
  return [item.title, item.cancelled ? "cancelled" : null, itemTime(item), doubtMark(item), item.place, ...about].filter(Boolean).join(", ");
}

const Star = () => <Icon name="star" filled className="mr-1 inline size-[0.95em] align-[-0.1em] text-(--kind)" />;

/** The outline says how sure something is: solid red overlaps, dashed red might, dashed in the kind's own color is a maybe. */
function outline(item: CalendarItem, overlapping: "SURE" | "POSSIBLY" | null) {
  if (overlapping) return clsx("border-2 border-danger", overlapping === "POSSIBLY" && "border-dashed");
  const uncertain = item.doubts.some((d) => d !== "NO_END" && d !== "APPROXIMATE");
  return clsx("border-(--kind)", uncertain ? "border border-l-4 border-dashed [border-left-style:solid]" : "border-l-4");
}

function EventBlock({ block, top, overlaps, onOpen }: { block: Block; top: string; overlaps: Overlap[]; onOpen: (item: CalendarItem) => void }) {
  const { item, column, columns, sure, possible } = block;
  const length = Math.max(item.end - item.start, LINE);
  const mark = doubtMark(item);
  const overlapping = sure.length > 0 ? "SURE" : possible.length > 0 ? "POSSIBLY" : null;
  const narrow = columns > 1;
  const lines = Math.floor((length * PIXELS_PER_MINUTE - 8) / 16);
  const title = (
    <>
      {item.source.type === "CLUB" && !narrow ? <Star /> : null}
      <span className={clsx(item.cancelled && "line-through")}>{item.title}</span>
    </>
  );
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={clsx(
        "absolute overflow-hidden rounded-lg bg-(--kind-soft) text-left leading-[1.28] text-ink hover:brightness-97",
        // Below 72rem, the whole calendar gets narrower.
        narrow ? "text-[0.71875rem] min-[72rem]:text-[0.78125rem]" : "text-[0.78125rem]",
        outline(item, overlapping),
        item.cancelled && "opacity-85",
      )}
      style={{ ...kindColors(item.kind), top, height: `calc(${tall(length)} - 2px)`, left: `calc(${(column * 100) / columns}% + 3px)`, width: `calc(${100 / columns}% - 6px)` }}
    >
      <span className="sr-only">{spoken(item, overlaps)}</span>
      <span aria-hidden="true" className="contents">
        {[...sure, ...possible].map((part) => (
          <span key={part.start} className="overlap-stripes absolute inset-x-0" style={{ top: `calc(${tall(part.start - item.start)} - 2px)`, height: tall(part.end - part.start) }} />
        ))}
        {/* What doesn't fit wraps out of sight as a whole, instead of being cut in half. */}
        {lines < 2 ? (
          <span className="relative flex h-full items-center px-1.5">
            <span className="flex h-[1.28em] w-full flex-wrap gap-x-1 overflow-hidden text-[0.8125rem]">
              <span className="max-w-full truncate font-semibold">{title}</span>
              <span className="text-ink/80">{mark ?? formatTime(timeOf(item.start)).slice(0, -3)}</span>
            </span>
          </span>
        ) : (
          <span className={clsx("relative block h-full", narrow ? "px-0.5" : "px-1.5", overlapping ? "py-0.5" : "py-1")}>
            <span className="flex h-full flex-col flex-wrap content-start overflow-hidden">
              <span
                className={clsx("w-full overflow-hidden font-semibold break-words hyphens-auto [-webkit-box-orient:vertical] [display:-webkit-box]", narrow ? "leading-[1.2]" : "text-[0.84375rem]")}
                style={{ WebkitLineClamp: Math.min(3, narrow ? lines : lines - 1) }}
              >
                {title}
              </span>
              <span className="w-full text-ink/80">
                {mark ? `${mark} · ` : ""}
                {keepTogether(itemTime(item))}
              </span>
              {item.place ? <span className="w-full truncate text-ink/80">{item.place}</span> : null}
            </span>
          </span>
        )}
      </span>
    </button>
  );
}

/** Things without a time of day, on top. */
function AllDayBlock({ item, overlaps, onOpen }: { item: CalendarItem; overlaps: Overlap[]; onOpen: (item: CalendarItem) => void }) {
  const overlapping = overlaps.some((o) => o.a === item || o.b === item);
  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className={clsx("relative flex w-full items-center gap-1 overflow-hidden rounded-md bg-(--kind-soft) px-1.5 py-0.5 text-left text-[0.8125rem] font-semibold hover:brightness-97", outline(item, overlapping ? "POSSIBLY" : null))}
      style={kindColors(item.kind)}
    >
      <span className="sr-only">{spoken(item, overlaps)}</span>
      {overlapping ? <Icon name="warning" className="text-danger" /> : null}
      <span aria-hidden="true" className={clsx("truncate", item.cancelled && "line-through")}>
        <Star />
        {item.title}
      </span>
    </button>
  );
}

/** The red line on top of everything that overlaps. Screen readers hear it with the events themselves. */
function Label({ label, top }: { label: OverlapLabel; top: string }) {
  return (
    <div
      aria-hidden="true"
      className={clsx(
        "absolute inset-x-[3px] flex flex-wrap items-center gap-x-1.5 overflow-hidden rounded-t-[7px] px-1.5 text-[0.78125rem] leading-[1.25rem] font-semibold",
        label.sure ? "bg-danger text-white" : "border-2 border-b-0 border-dashed border-danger bg-danger-tint text-danger",
      )}
      style={{ top, height: `calc(${tall(LINE)} + 2px)` }}
    >
      <span className="flex max-w-full items-center gap-1 truncate">
        <Icon name="warning" />
        {label.text}
      </span>
      {label.time ? <span>{label.time}</span> : null}
    </div>
  );
}
