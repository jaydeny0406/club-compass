import Link from "next/link";
import clsx from "clsx";
import { Pill } from "./badges";
import { JoinPill } from "./schedule-view";
import { categoryHeaderClass, isBeginnerFriendly } from "@/lib/activities/catalog";
import { formatWeeklyHours, NOT_PROVIDED } from "@/lib/activities/format";
import { primaryCategory, type ActivityRecord } from "@/lib/activities/records";
import { summarizeMeetings } from "@/lib/activities/schedule";
import { cardClass } from "@/components/ui/styles";

/**
 * Activity summary card: enough to make a first decision. A solid header in the main category's
 * color carries the category name and the activity name, so cards are easy to tell apart.
 * `actions` holds Save / Compare.
 */
export function ActivityCard({
  record,
  schoolSlug,
  timeZone,
  today,
  actions,
}: {
  record: ActivityRecord;
  schoolSlug: string;
  timeZone: string;
  today: string;
  actions?: React.ReactNode;
}) {
  const primary = primaryCategory(record);
  const { profile, activity } = record;
  return (
    <article className={clsx(cardClass, "flex h-full flex-col overflow-hidden")} aria-labelledby={`card-${activity.id}`}>
      <header className={clsx("space-y-1 px-5 py-4 text-white", categoryHeaderClass(primary?.colorKey ?? "other"))}>
        {primary ? (
          <p className="text-xs font-semibold uppercase tracking-wide text-white/90">
            <span className="sr-only">Main category: </span>
            {primary.name}
          </p>
        ) : null}
        <h2 id={`card-${activity.id}`} className="text-xl font-bold leading-snug sm:text-2xl">
          <Link href={`/s/${schoolSlug}/activities/${activity.slug}`} className="underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-white">
            {activity.name}
          </Link>
        </h2>
      </header>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap gap-2">
          <Pill>
            <span className="sr-only">Format: </span>
            {activity.typeName}
          </Pill>
          {isBeginnerFriendly(profile.experience_level) ? <Pill tone="success">✓ Beginner friendly</Pill> : null}
        </div>
        <p className="line-clamp-3 text-sm">{profile.summary}</p>
        <dl className="mt-auto space-y-1 text-sm">
          <div className="flex gap-1">
            <dt className="text-ink-muted">Time:</dt>
            <dd>{formatWeeklyHours(profile.weekly_hours_typical, profile.weekly_hours_max)}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-ink-muted">Meets:</dt>
            <dd>{summarizeMeetings(record.meetings) ?? (profile.schedule_notes ? "See schedule notes" : NOT_PROVIDED)}</dd>
          </div>
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <JoinPill record={record} timeZone={timeZone} today={today} />
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      </div>
    </article>
  );
}
