import { Link } from "@/components/ui/link";
import clsx from "clsx";
import { LastYearPill, Pill } from "./badges";
import { ClubPicture } from "./club-picture";
import { JoinPill } from "./join-answer";
import { categoryHeaderClass } from "@/lib/activities/catalog";
import { NOT_PROVIDED } from "@/lib/activities/format";
import { primaryCategory, type ActivityRecord } from "@/lib/activities/records";
import { summarizeMeetings } from "@/lib/activities/schedule";
import { formatWeeklyHours } from "@/lib/activities/weekly-hours";
import { cardClass } from "@/components/ui/styles";

/**
 * Activity summary card: enough to make a first decision. A solid header in the main category's
 * color carries the category name and the activity name, so cards are easy to tell apart. The club's
 * picture is above it, if there is one.
 * `actions` holds Save / Compare.
 */
export function ActivityCard({
  record,
  schoolSlug,
  timeZone,
  today,
  actions,
  titleAs: Title = "h2",
}: {
  record: ActivityRecord;
  schoolSlug: string;
  timeZone: string;
  today: string;
  actions?: React.ReactNode;
  /** "h3" when the cards are below a heading of their own. */
  titleAs?: "h2" | "h3";
}) {
  const primary = primaryCategory(record);
  const { profile, activity } = record;
  return (
    <article className={clsx(cardClass, "flex h-full flex-col overflow-hidden")} aria-labelledby={`card-${activity.id}`}>
      {activity.picture ? <ClubPicture picture={activity.picture} size="small" alt="" /> : null}
      <header className={clsx("space-y-1 px-5 py-4 text-white", categoryHeaderClass(primary?.colorKey ?? "other"))}>
        {primary ? (
          <p className="text-xs font-semibold uppercase tracking-wide">
            <span className="sr-only">Main category: </span>
            {primary.name}
          </p>
        ) : null}
        <Title id={`card-${activity.id}`} className="text-xl font-bold leading-snug sm:text-2xl">
          <Link href={`/s/${schoolSlug}/activities/${activity.slug}`} className="underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-white">
            {activity.name}
          </Link>
        </Title>
      </header>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap gap-2">
          <Pill>
            <span className="sr-only">Format: </span>
            {activity.typeName}
          </Pill>
          <LastYearPill profile={profile} />
        </div>
        <p className="line-clamp-3 text-sm">{profile.summary}</p>
        <dl className="mt-auto space-y-1 text-sm">
          <div className="flex gap-1">
            <dt className="text-ink-muted">Time:</dt>
            <dd>{formatWeeklyHours(record.meetings, record.year)}</dd>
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
