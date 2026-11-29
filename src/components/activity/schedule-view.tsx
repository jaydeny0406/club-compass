// Student-facing schedule, events, and "Can I join?" blocks. Text and icons carry meaning, not color.
import clsx from "clsx";
import type { ActivityRecord } from "@/lib/activities/records";
import { describeMeeting, eventTypeLabel, formatEventWhen } from "@/lib/activities/schedule";
import { canJoinInOctober, computeJoinStatus, type JoinState } from "@/lib/activities/join-status";
import { joinInputFor } from "@/lib/activities/join-input";
import { utcToZoned } from "@/lib/dates/zoned";
import { NOT_PROVIDED } from "@/lib/activities/format";

const STATE_STYLE: Record<JoinState, { icon: string; className: string }> = {
  OPEN_NOW: { icon: "✓", className: "border-success/30 bg-success-soft text-success" },
  ROLLING: { icon: "✓", className: "border-success/30 bg-success-soft text-success" },
  UPCOMING: { icon: "◷", className: "border-brand/20 bg-brand-soft text-brand-strong" },
  CLOSED: { icon: "✕", className: "border-danger/30 bg-danger-soft text-danger" },
  CHECK: { icon: "?", className: "border-warning/30 bg-warning-soft text-warning" },
};

export function JoinAnswer({ record, timeZone, today }: { record: ActivityRecord; timeZone: string; today: string }) {
  const input = joinInputFor(record, timeZone);
  const status = computeJoinStatus(input, today);
  const october = canJoinInOctober(input);
  const style = STATE_STYLE[status.state];
  return (
    <div className={clsx("space-y-2 rounded-lg border p-4", style.className)} data-testid="join-answer">
      <p className="flex items-center gap-2 font-semibold">
        <span aria-hidden="true">{style.icon}</span>
        <span>Can I join? {status.label}</span>
      </p>
      <p className="text-sm text-ink">{status.detail}</p>
      {october ? (
        <p className="text-sm text-ink">
          <strong>Can I still join in October?</strong> {october.text}
        </p>
      ) : null}
      {record.profile.join_window_note ? <p className="text-sm text-ink">{record.profile.join_window_note}</p> : null}
    </div>
  );
}

export function JoinPill({ record, timeZone, today }: { record: ActivityRecord; timeZone: string; today: string }) {
  const status = computeJoinStatus(joinInputFor(record, timeZone), today);
  const style = STATE_STYLE[status.state];
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", style.className)}>
      <span aria-hidden="true">{style.icon}</span>
      {status.label}
    </span>
  );
}

export function MeetingsView({ record }: { record: ActivityRecord }) {
  const { meetings, profile } = record;
  if (meetings.length === 0 && !profile.schedule_notes) return <p className="italic text-ink-muted">{NOT_PROVIDED}</p>;
  return (
    <div className="space-y-3">
      {meetings.length > 0 ? (
        <ul className="space-y-3">
          {meetings.map((m) => {
            const d = describeMeeting(m);
            return (
              <li key={m.id} className="rounded-lg border border-line p-3">
                <p className="font-semibold">
                  {d.title}
                  {m.attendance_requirement === "OPTIONAL" ? <span className="ml-2 text-sm font-normal text-ink-muted">(optional)</span> : null}
                </p>
                <p>{d.when}</p>
                <p className="text-sm text-ink-muted">{[d.dates, d.location].filter(Boolean).join(" · ") || null}</p>
                {d.precisionNote ? (
                  <p className="text-sm text-warning">
                    <span aria-hidden="true">! </span>
                    {d.precisionNote}
                  </p>
                ) : null}
                {d.notes ? <p className="text-sm">{d.notes}</p> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {profile.schedule_notes ? <p className="whitespace-pre-line">{profile.schedule_notes}</p> : null}
    </div>
  );
}

export function EventsView({ record, timeZone, today }: { record: ActivityRecord; timeZone: string; today: string }) {
  const upcoming = record.events.filter((e) => utcToZoned(e.ends_at ?? e.starts_at, timeZone).date >= today);
  if (upcoming.length === 0) return <p className="text-ink-muted">No upcoming events listed.</p>;
  return (
    <ul className="space-y-3">
      {upcoming.map((e) => (
        <li key={e.id} className={clsx("rounded-lg border border-line p-3", e.event_status === "CANCELLED" && "opacity-70")}>
          <p className="font-semibold">
            {e.event_status === "CANCELLED" ? <span className="mr-1 text-danger">Cancelled:</span> : null}
            {e.title} <span className="text-sm font-normal text-ink-muted">({eventTypeLabel(e.event_type)})</span>
          </p>
          <p>{formatEventWhen(e, timeZone)}</p>
          <p className="text-sm text-ink-muted">
            {[
              e.location,
              e.attendance_requirement === "OPTIONAL" ? "Optional" : e.attendance_requirement === "REQUIRED" ? "Required" : null,
              e.event_status === "TENTATIVE" ? "Tentative" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {e.description ? <p className="text-sm">{e.description}</p> : null}
          {e.travel_note ? <p className="text-sm">Travel: {e.travel_note}</p> : null}
          {e.external_url ? (
            <a href={e.external_url} target="_blank" rel="noopener noreferrer" className="text-sm text-brand underline">
              More details<span className="sr-only"> about {e.title} (opens in a new tab)</span>
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Profile-view props for schedule, events and joining. */
export function scheduleSections(record: ActivityRecord, timeZone: string, today: string) {
  return {
    joinAnswer: <JoinAnswer record={record} timeZone={timeZone} today={today} />,
    schedule: <MeetingsView record={record} />,
    events: <EventsView record={record} timeZone={timeZone} today={today} />,
  };
}
