import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth/session";
import { loadPublishedActivity } from "@/features/activities/queries";
import { ActivityProfileView } from "@/components/activity/profile-view";
import { scheduleSections } from "@/components/activity/schedule-view";
import { todayInZone } from "@/lib/dates/zoned";
import { formatDate } from "@/lib/activities/format";

export async function generateMetadata({ params }: PageProps<"/s/[schoolSlug]/activities/[activitySlug]">): Promise<Metadata> {
  const { activitySlug } = await params;
  return { title: activitySlug.replace(/-/g, " ") };
}

export default async function ActivityPage({ params }: PageProps<"/s/[schoolSlug]/activities/[activitySlug]">) {
  const { schoolSlug, activitySlug } = await params;
  const ctx = await requireArea(schoolSlug, "student");
  const record = await loadPublishedActivity(ctx.school.id, activitySlug);
  if (!record) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link href={`/s/${schoolSlug}/explore`} className="text-sm font-semibold text-brand">
        ← All activities
      </Link>
      <ActivityProfileView record={record} {...scheduleSections(record, ctx.school.timezone, todayInZone(ctx.school.timezone))} />
      <p className="text-sm text-ink-muted">
        Information provided by the activity&apos;s staff. Last updated {formatDate(record.profile.updated_at, ctx.school.timezone)}.
      </p>
    </div>
  );
}
