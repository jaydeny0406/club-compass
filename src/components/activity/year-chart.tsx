import clsx from "clsx";
import { ClubCard } from "./club-card";
import type { ActivityRecord } from "@/lib/activities/records";
import { eventLocalDate, type ActivityEvent } from "@/lib/activities/schedule";
import { formatWeeklyHours, weeklyHours } from "@/lib/activities/weekly-hours";
import { LONGEST_NAME, buildYearChart, type ChartPin, type YearChart } from "@/lib/activities/year-chart";
import { formatPlainDate } from "@/lib/dates/zoned";

const ROW = 22;
/** Space above the busiest bar: names, and enough of the pins to see where they point. */
const roomFor = (rows: number) => (rows === 0 ? 0 : Math.max(55, rows * ROW + 14));
const percent = (share: number) => `${(share * 100).toFixed(2)}%`;
const monthName = (month: string) => new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

function Pin({ pin, size }: { pin: ChartPin; size: "wide" | "narrow" }) {
  const place = pin[size];
  // The space between the pin and the edge that its name points to, in percent of the drawing.
  const room = place?.side === "left" ? pin.left : 1 - pin.left;
  return (
    <div
      className={clsx("absolute w-0", place && "border-l-2 border-accent-strong", size === "wide" ? "hidden @min-[640px]:block" : "@min-[640px]:hidden")}
      style={{ left: percent(pin.left), bottom: pin.bottom, ...(place ? { top: place.row * ROW } : { height: 0 }) }}
      title={`${formatPlainDate(pin.date)}: ${pin.title}`}
    >
      {/* The invisible ring around the dot makes it easier to point at. */}
      <span className="absolute -bottom-[5px] -left-[6px] size-2.5 rounded-full bg-accent-strong ring-2 ring-white before:absolute before:-inset-2" />
      {place ? (
        <span
          className={clsx(
            "absolute -top-0.5 truncate leading-tight font-semibold text-accent-strong",
            size === "wide" ? "text-sm" : "text-[0.8125rem]",
            place.side === "left" ? "right-2" : "left-2",
          )}
          style={{ maxWidth: `min(${LONGEST_NAME[size]}px, calc(${(room * 100).toFixed(2)}cqw - 0.75rem))` }}
        >
          {pin.title}
        </span>
      ) : null}
    </div>
  );
}

function Drawing({ chart, sameAllYear, partial }: { chart: YearChart; sameAllYear: string | null; partial: boolean }) {
  const heights = { "--narrow": `${chart.barsHeight + roomFor(chart.rows.narrow)}px`, "--wide": `${chart.barsHeight + roomFor(chart.rows.wide)}px` } as React.CSSProperties;
  return (
    <div aria-hidden="true" className="@container pt-1">
      <div className="relative h-(--narrow) @min-[640px]:h-(--wide)" style={heights}>
        {chart.bars.map((bar) => {
          const amount = bar.hours < 1 ? "Under 1 hour a week" : `${bar.hours} ${bar.hours === 1 ? "hour" : "hours"} a week`;
          const label = sameAllYear ?? (partial ? `At least ${amount.toLowerCase()}` : amount);
          const long = label.length > 17;
          return (
            <div
              key={bar.from}
              className={clsx("@container absolute bottom-0 overflow-hidden rounded-t-lg", bar.busiest ? "bg-club text-white" : "bg-club-mid text-club-deep")}
              style={{ left: percent(bar.left), width: `calc(${percent(bar.width)} - 2px)`, height: bar.height }}
              title={`${formatPlainDate(bar.from)} – ${formatPlainDate(bar.lastDay)}: ${label}`}
            >
              {/* The longest wording that fits in this bar, or none in a very narrow one. */}
              <p className={clsx("hidden px-2 py-1.5 text-[0.8125rem] leading-tight font-semibold whitespace-nowrap @min-[13rem]:px-3 @min-[13rem]:py-2 @min-[13rem]:text-[0.9375rem]", long ? "@min-[11.5rem]:block" : "@min-[7.5rem]:block")}>{label}</p>
              <p className={clsx("hidden px-2 py-1.5 text-[0.8125rem] leading-tight font-semibold whitespace-nowrap @min-[3.75rem]:block", long ? "@min-[11.5rem]:hidden" : "@min-[7.5rem]:hidden")}>
                {bar.hours < 1 ? "<1" : bar.hours}
                {partial ? "+" : ""} {bar.hours > 1 || partial ? "hrs" : "hr"}
              </p>
            </div>
          );
        })}
        {chart.pins.map((pin) => (
          <Pin key={`wide-${pin.id}`} pin={pin} size="wide" />
        ))}
        {chart.pins.map((pin) => (
          <Pin key={`narrow-${pin.id}`} pin={pin} size="narrow" />
        ))}
      </div>
      <ul
        className={clsx("grid border-t-2 border-line pt-2 text-center text-ink-muted @min-[400px]:text-sm", chart.months.length > 10 ? "text-[0.6875rem]" : "text-[0.8125rem]")}
        style={{ gridTemplateColumns: `repeat(${chart.months.length}, minmax(0, 1fr))` }}
      >
        {chart.months.map((month) => (
          <li key={month}>{monthName(month)}</li>
        ))}
      </ul>
    </div>
  );
}

/** The school year at a glance: hours a week as bars, coming events as pins. Hidden when no hours are known. */
export function YearAtAGlance({ record, events, timeZone, className }: { record: ActivityRecord; events: ActivityEvent[]; timeZone: string; className?: string }) {
  const { meetings, year } = record;
  const dates = events.filter((e) => e.event_status !== "CANCELLED").map((e) => ({ id: e.id, title: e.title, date: eventLocalDate(e, timeZone) }));
  const chart = buildYearChart(meetings, dates, year);
  if (!chart) return null;
  const sameAllYear = chart.bars.every((b) => b.busiest) ? formatWeeklyHours(meetings, year, "long") : null;
  return (
    <ClubCard id="year" title="The school year at a glance" className={className}>
      <Drawing chart={chart} sameAllYear={sameAllYear} partial={weeklyHours(meetings, year)?.partial ?? false} />
      <ul className="sr-only">
        {chart.bars.map((b) => (
          <li key={b.from}>
            {formatPlainDate(b.from)} to {formatPlainDate(b.lastDay)}: {sameAllYear ?? `${b.hours} ${b.hours === 1 ? "hour" : "hours"} a week`}
          </li>
        ))}
        {chart.pins.map((p) => (
          <li key={p.id}>
            {formatPlainDate(p.date)}: {p.title}
          </li>
        ))}
      </ul>
    </ClubCard>
  );
}
