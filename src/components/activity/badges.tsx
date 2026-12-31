import clsx from "clsx";
import { categoryClasses, STATUS_LABEL, STATUS_TONE, type ProfileStatus } from "@/lib/activities/catalog";
import { uncheckedSource } from "@/lib/activities/page-check";
import type { ProfileRow } from "@/lib/activities/records";

export function CategoryChip({ name, colorKey, primary }: { name: string; colorKey: string; primary?: boolean }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        categoryClasses(colorKey),
      )}
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />
      {name}
      {primary ? <span className="sr-only"> (main category)</span> : null}
    </span>
  );
}

const TONE_CLASS = {
  neutral: "bg-cat-other-soft text-cat-other border-cat-other/30",
  info: "bg-brand-soft text-brand-strong border-brand/20",
  warning: "bg-warning-soft text-warning-ink border-warning/30",
  success: "bg-success-soft text-success-ink border-success/30",
  danger: "bg-danger-soft text-danger-ink border-danger/30",
} as const;

export function StatusBadge({ status }: { status: ProfileStatus }) {
  return (
    <span className={clsx("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", TONE_CLASS[STATUS_TONE[status]])}>
      <span className="sr-only">Status: </span>
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Only there while nobody has checked the page in the new school year. */
export function LastYearPill({ profile }: { profile: ProfileRow }) {
  return uncheckedSource(profile) === "LAST_YEAR" ? <Pill tone="warning">Last year’s information</Pill> : null;
}

export function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: keyof typeof TONE_CLASS }) {
  return (
    <span className={clsx("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold", TONE_CLASS[tone])}>
      {children}
    </span>
  );
}
