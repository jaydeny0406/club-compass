import type { Metadata } from "next";
import Link from "next/link";
import { loadEditor } from "@/features/activities/editor-data";
import { ActivityProfileView } from "@/components/activity/profile-view";
import { scheduleSections } from "@/components/activity/schedule-view";
import { REVIEW_STEP } from "@/lib/activities/questionnaire";
import { todayInZone } from "@/lib/dates/zoned";
import { StatusBadge } from "@/components/activity/badges";
import { StatusActions } from "@/features/activities/status-actions";
import { findOpenImport } from "@/features/import/queries";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Preview" };

export default async function PreviewPage({ params }: PageProps<"/s/[schoolSlug]/staff/activities/[activityId]/preview">) {
  const { schoolSlug, activityId } = await params;
  const { ctx, record, completeness } = await loadEditor(schoolSlug, activityId);
  const base = `/s/${schoolSlug}/staff/activities/${activityId}`;
  const openImport = ctx.role === "ADMIN" ? await findOpenImport(ctx.school.id, activityId) : null;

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

      <ActivityProfileView record={record} {...scheduleSections(record, ctx.school.timezone, todayInZone(ctx.school.timezone))} />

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
