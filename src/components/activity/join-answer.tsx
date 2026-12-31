// Short "Can I join?" answers: a pill for activity cards, and a box for the editor. The club page
// has its own (join-card.tsx). Text and icons carry the meaning, not only color.
import clsx from "clsx";
import { joinInputFor, joinStatusFor } from "@/lib/activities/join-input";
import { canJoinInOctober, type JoinState } from "@/lib/activities/join-status";
import type { ActivityRecord } from "@/lib/activities/records";

const STATE_STYLE: Record<JoinState, { icon: string; className: string }> = {
  OPEN_NOW: { icon: "✓", className: "border-success/30 bg-success-soft text-success-ink" },
  ROLLING: { icon: "✓", className: "border-success/30 bg-success-soft text-success-ink" },
  UPCOMING: { icon: "◷", className: "border-brand/20 bg-brand-soft text-brand-strong" },
  CLOSED: { icon: "✕", className: "border-danger/30 bg-danger-soft text-danger-ink" },
  CHECK: { icon: "?", className: "border-warning/30 bg-warning-soft text-warning-ink" },
};

type Props = { record: ActivityRecord; timeZone: string; today: string };

export function JoinAnswer({ record, timeZone, today }: Props) {
  const status = joinStatusFor(record, timeZone, today);
  const october = canJoinInOctober(joinInputFor(record, timeZone));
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

export function JoinPill({ record, timeZone, today }: Props) {
  const status = joinStatusFor(record, timeZone, today);
  const style = STATE_STYLE[status.state];
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", style.className)}>
      <span aria-hidden="true">{style.icon}</span>
      {status.label}
    </span>
  );
}
