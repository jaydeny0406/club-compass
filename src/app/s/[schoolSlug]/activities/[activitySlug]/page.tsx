import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth/session";
import { canEditActivity, loadPublishedActivity } from "@/features/activities/queries";
import { ActivityProfileView } from "@/components/activity/profile-view";
import { Icon } from "@/components/ui/icon";
import { bannerButtonClass } from "@/components/ui/styles";
import { todayInZone } from "@/lib/dates/zoned";
import { formatDate } from "@/lib/activities/format";
import { loadSavedActivityIds } from "@/features/plans/queries";
import { SaveButton } from "@/features/plans/save-button";
import { InterestPanel } from "@/features/interest/interest-panel";
import { loadInterestStart } from "@/features/interest/queries";
import { joinStatusFor } from "@/lib/activities/join-input";
import { CompareToggle } from "@/features/compare/compare-selection";

export async function generateMetadata({ params }: PageProps<"/s/[schoolSlug]/activities/[activitySlug]">): Promise<Metadata> {
  const { schoolSlug, activitySlug } = await params;
  const { school } = await requireArea(schoolSlug, "student");
  const record = await loadPublishedActivity(school.id, activitySlug);
  return { title: record?.activity.name ?? "Page not found" };
}

export default async function ActivityPage({ params }: PageProps<"/s/[schoolSlug]/activities/[activitySlug]">) {
  const { schoolSlug, activitySlug } = await params;
  const ctx = await requireArea(schoolSlug, "student");
  const [record, saved, interestStart] = await Promise.all([
    loadPublishedActivity(ctx.school.id, activitySlug),
    loadSavedActivityIds(ctx.school.id, ctx.user.id),
    ctx.role === "STUDENT" ? loadInterestStart(ctx.school.id, ctx.user) : null,
  ]);
  if (!record) notFound();

  const { activity } = record;
  const canEdit = await canEditActivity(ctx.school.id, ctx.role, ctx.user.id, activity.id);
  const timeZone = ctx.school.timezone;
  const today = todayInZone(timeZone);
  const student = interestStart?.(activity.id) ?? null;
  // A club that is closed for the season takes no new names, but whoever signed up can still change that.
  const showInterest = Boolean(student?.sent) || joinStatusFor(record, timeZone, today).state !== "CLOSED";
  const toolbar = (
    <>
      <Link href={`/s/${schoolSlug}/explore`} className="flex min-h-10 items-center gap-2 text-[0.9375rem] font-medium underline-offset-4 hover:underline">
        <Icon name="back" />
        All activities
      </Link>
      <div className="flex flex-wrap items-start gap-2.5">
        {canEdit ? (
          <Link href={`/s/${schoolSlug}/staff/activities/${activity.id}/edit?step=1`} className={bannerButtonClass("outline")}>
            <Icon name="pencil" />
            Edit
          </Link>
        ) : null}
        <CompareToggle id={activity.id} name={activity.name} onBanner />
        <SaveButton schoolSlug={schoolSlug} activityId={activity.id} activityName={activity.name} initiallySaved={saved.has(activity.id)} onBanner />
      </div>
    </>
  );

  return (
    // The banner starts right below the site's own header.
    <div className="-mt-6 space-y-6 sm:-mt-8">
      <ActivityProfileView
        record={record}
        timeZone={timeZone}
        today={today}
        toolbar={toolbar}
        interest={
          showInterest ? (
            <InterestPanel
              schoolSlug={schoolSlug}
              activityId={activity.id}
              activityName={activity.name}
              student={student && { ...student, sentOn: student.sent && formatDate(student.sent.sentAt, timeZone) }}
            />
          ) : undefined
        }
      />
      <p className="text-[0.90625rem] text-ink-muted">
        Information provided by the activity&apos;s staff. Last updated {formatDate(record.profile.updated_at, timeZone)}.
      </p>
    </div>
  );
}
