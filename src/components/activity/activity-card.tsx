import Link from "next/link";
import { CategoryChip, Pill } from "./badges";
import { JoinPill } from "./schedule-view";
import { isBeginnerFriendly } from "@/lib/activities/catalog";
import { formatWeeklyHours, NOT_PROVIDED } from "@/lib/activities/format";
import { primaryCategory, type ActivityRecord } from "@/lib/activities/records";
import { summarizeMeetings } from "@/lib/activities/schedule";
import { categoryAccentClass } from "@/lib/activities/catalog";
import { cardClass } from "@/components/ui/styles";
import clsx from "clsx";

/** Activity summary card: enough to make a first decision. `actions` holds Save / Compare. */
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
    <article
      className={clsx(cardClass, "flex flex-col gap-3 border-t-4 p-5", categoryAccentClass(primary?.colorKey ?? "other"))}
      aria-labelledby={`card-${activity.id}`}
    >
      <div className="flex flex-wrap gap-2">
        {primary ? <CategoryChip name={primary.name} colorKey={primary.colorKey} primary /> : null}
        <Pill>{activity.typeName}</Pill>
        {isBeginnerFriendly(profile.experience_level) ? <Pill tone="success">✓ Beginner friendly</Pill> : null}
      </div>
      <h2 id={`card-${activity.id}`} className="text-lg font-semibold">
        <Link href={`/s/${schoolSlug}/activities/${activity.slug}`} className="hover:underline">
          {activity.name}
        </Link>
      </h2>
      <p className="text-sm">{profile.summary}</p>
      <dl className="mt-auto space-y-1 text-sm">
        <div className="flex gap-1">
          <dt className="text-ink-muted">Time:</dt>
          <dd>{formatWeeklyHours(profile.weekly_hours_min, profile.weekly_hours_typical, profile.weekly_hours_max)}</dd>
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
    </article>
  );
}
