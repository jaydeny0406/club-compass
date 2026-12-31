import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { loadEditor } from "@/features/activities/editor-data";
import { staffPageTitle } from "@/features/activities/page-title";
import { ActivityProfileView } from "@/components/activity/profile-view";
import { InterestPanel } from "@/features/interest/interest-panel";
import { joinStatusFor } from "@/lib/activities/join-input";
import { REVIEW_STEP } from "@/lib/activities/questionnaire";
import { todayInZone } from "@/lib/dates/zoned";
import { StatusBadge } from "@/components/activity/badges";
import { StatusActions } from "@/features/activities/status-actions";
import { findOpenImport } from "@/features/import/queries";
import { buttonClass, cardClass } from "@/components/ui/styles";

type Props = PageProps<"/s/[schoolSlug]/staff/activities/[activityId]/preview">;

export const generateMetadata = ({ params }: Props): Promise<Metadata> => staffPageTitle(params, (club) => `Preview of ${club}`);

export default async function PreviewPage({ params }: Props) {
  const { schoolSlug, activityId } = await params;
  const { ctx, record, completeness } = await loadEditor(schoolSlug, activityId);
  const base = `/s/${schoolSlug}/staff/activities/${activityId}`;
  const openImport = ctx.role === "ADMIN" ? await findOpenImport(ctx.school.id, activityId) : null;
  const timeZone = ctx.school.timezone;
  const today = todayInZone(timeZone);
  const isClosed = joinStatusFor(record, timeZone, today).state === "CLOSED";

  return (
    <div className="space-y-6">
      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3 border-dashed p-4`}>
        <div className="flex flex-wrap items-center gap-2">
          <strong>Student preview</strong>
          <StatusBadge status={record.profile.status} />
          <span className="text-sm text-ink-muted">This is exactly what students see once it is published.</span>
        </div>
        <div className="flex gap-2">
          <Link href={`${base}/edit?step=1`} className={buttonClass("secondary", "sm")}>
            Edit
          </Link>
          {openImport ? (
            <Link href={`/s/${schoolSlug}/admin/import/${openImport.importId}#club-${openImport.itemId}`} className={buttonClass("primary", "sm")}>
              Back to the import
            </Link>
          ) : (
            <Link href={`${base}/edit?step=${REVIEW_STEP}`} className={buttonClass("primary", "sm")}>
              Review and publish
            </Link>
          )}
        </div>
      </div>

      <ActivityProfileView
        record={record}
        timeZone={timeZone}
        today={today}
        interest={isClosed ? undefined : <InterestPanel schoolSlug={schoolSlug} activityId={activityId} activityName={record.activity.name} student={null} />}
      />

      {ctx.role === "ADMIN" && !openImport ? (
        <section aria-labelledby="admin-review" className={`${cardClass} space-y-3 p-5`}>
          <h2 id="admin-review" className="text-lg font-semibold">
            Admin review
          </h2>
          <StatusActions
            schoolSlug={schoolSlug}
            activityId={activityId}
            status={record.profile.status}
            isAdmin
            requireReview={ctx.school.requireReview}
            canSubmit={completeness.missing.length === 0}
          />
        </section>
      ) : null}
    </div>
  );
}
