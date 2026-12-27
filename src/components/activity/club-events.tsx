import clsx from "clsx";
import { ClubCard } from "./club-card";
import { Icon } from "@/components/ui/icon";
import { eventTile, eventTypeLabel, type ActivityEvent } from "@/lib/activities/schedule";

const TAG = "rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium";

function tagsFor(e: ActivityEvent): { label: string; className: string }[] {
  const type = eventTypeLabel(e.event_type);
  const plain = "bg-club-tint text-club-deep";
  return [
    ...(e.event_status === "CANCELLED" ? [{ label: "Cancelled", className: "bg-danger-soft text-red-800" }] : []),
    // "Regional tournament" already says what it is.
    ...(e.event_type !== "OTHER" && !e.title.toLowerCase().includes(type.toLowerCase()) ? [{ label: type, className: plain }] : []),
    ...(e.attendance_requirement === "REQUIRED" ? [{ label: "Required", className: plain }] : []),
    ...(e.attendance_requirement === "OPTIONAL" ? [{ label: "Optional", className: plain }] : []),
    ...(e.event_status === "TENTATIVE" ? [{ label: "Tentative", className: "bg-warning-soft text-yellow-900" }] : []),
  ];
}

function EventRow({ event: e, timeZone }: { event: ActivityEvent; timeZone: string }) {
  const tile = eventTile(e, timeZone);
  const cancelled = e.event_status === "CANCELLED";
  return (
    <li className="grid grid-cols-[4.25rem_minmax(0,1fr)] gap-3.5 border-line py-4 not-first:border-t first:pt-0 last:pb-0 sm:gap-4.5">
      <time dateTime={tile.date} className="self-start overflow-hidden rounded-xl border border-line text-center">
        <span className="sr-only">{tile.full}</span>
        <span aria-hidden="true">
          <span className="block bg-club py-1.5 text-sm leading-none font-semibold text-white">{tile.month}</span>
          <span className="block pt-1 text-[1.75rem] leading-tight font-bold">{tile.day}</span>
          <span className="block pb-1.5 text-[0.8125rem] leading-tight text-ink-muted">{tile.weekday}</span>
        </span>
      </time>
      <div className="min-w-0 space-y-1 text-[0.9375rem]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className={clsx("text-lg leading-snug font-semibold break-words", cancelled && "text-ink-muted line-through")}>{e.title}</h3>
          {tagsFor(e).map((tag) => (
            <span key={tag.label} className={clsx(TAG, tag.className)}>
              {tag.label}
            </span>
          ))}
        </div>
        <p className="flex flex-wrap gap-x-4.5 gap-y-0.5 text-ink-muted">
          <span className="flex items-center gap-1.75">
            <Icon name="clock" />
            {tile.time}
          </span>
          {e.location ? (
            <span className="flex min-w-0 items-center gap-1.75">
              <Icon name="place" />
              <span className="min-w-0 break-words">{e.location}</span>
            </span>
          ) : null}
        </p>
        {e.description ? <p className="whitespace-pre-line">{e.description}</p> : null}
        {e.travel_note ? <p className="whitespace-pre-line">{e.travel_note}</p> : null}
        {e.external_url ? (
          <a href={e.external_url} target="_blank" rel="noopener noreferrer" className="inline-block font-medium text-club-deep underline underline-offset-2">
            More details<span className="sr-only"> about {e.title} (opens in a new tab)</span>
          </a>
        ) : null}
      </div>
    </li>
  );
}

export function ClubEvents({ events, timeZone, className }: { events: ActivityEvent[]; timeZone: string; className?: string }) {
  if (events.length === 0) return null;
  return (
    <ClubCard id="events" title="Upcoming events" className={className}>
      <ul>
        {events.map((e) => (
          <EventRow key={e.id} event={e} timeZone={timeZone} />
        ))}
      </ul>
    </ClubCard>
  );
}
