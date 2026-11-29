import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { listPublishedActivities } from "@/features/activities/queries";
import { formatWeeklyHours } from "@/lib/activities/format";
import { isBeginnerFriendly } from "@/lib/activities/catalog";
import { primaryCategory } from "@/lib/activities/records";
import { CategoryChip, Pill } from "@/components/activity/badges";
import { cardClass } from "@/components/ui/styles";
import { JoinPill } from "@/components/activity/schedule-view";
import { summarizeMeetings } from "@/lib/activities/schedule";
import { todayInZone } from "@/lib/dates/zoned";

export const metadata: Metadata = { title: "Explore activities" };

export default async function ExplorePage({ params }: PageProps<"/s/[schoolSlug]/explore">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "student");
  const activities = await listPublishedActivities(school.id);
  const today = todayInZone(school.timezone);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Explore activities</h1>
        <p className="text-ink-muted">
          {activities.length} {activities.length === 1 ? "activity" : "activities"} at {school.name}
        </p>
      </div>
      {activities.length === 0 ? (
        <p className={`${cardClass} p-6 text-ink-muted`}>No activities have been published yet. Check back soon.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activities.map((record) => {
            const primary = primaryCategory(record);
            const { profile, activity } = record;
            return (
              <li key={activity.id} className={`${cardClass} flex flex-col gap-3 p-5`}>
                <div className="flex flex-wrap gap-2">
                  {primary ? <CategoryChip name={primary.name} colorKey={primary.colorKey} primary /> : null}
                  <Pill>{activity.typeName}</Pill>
                  {isBeginnerFriendly(profile.experience_level) ? <Pill tone="success">✓ Beginner friendly</Pill> : null}
                </div>
                <h2 className="text-lg font-semibold">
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
                    <dd>{summarizeMeetings(record.meetings) ?? (profile.schedule_notes ? "See schedule notes" : "Not provided")}</dd>
                  </div>
                </dl>
                <div>
                  <JoinPill record={record} timeZone={school.timezone} today={today} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
