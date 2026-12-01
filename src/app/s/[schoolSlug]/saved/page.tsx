import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { listPublishedActivities } from "@/features/activities/queries";
import { loadSavedActivityIds } from "@/features/plans/queries";
import { SaveButton } from "@/features/plans/save-button";
import { CompareToggle } from "@/features/compare/compare-selection";
import { todayInZone } from "@/lib/dates/zoned";
import { ActivityCard } from "@/components/activity/activity-card";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Saved Activities" };

export default async function SavedActivitiesPage({ params }: PageProps<"/s/[schoolSlug]/saved">) {
  const { schoolSlug } = await params;
  const { school, user } = await requireArea(schoolSlug, "student");
  const [all, saved] = await Promise.all([listPublishedActivities(school.id), loadSavedActivityIds(school.id, user.id)]);
  const today = todayInZone(school.timezone);
  // Newest saves first; activities that were unpublished since saving are left out.
  const byId = new Map(all.map((r) => [r.activity.id, r]));
  const records = [...saved].map((id) => byId.get(id)).filter((r) => r !== undefined);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Saved Activities</h1>
        <p className="text-ink-muted">Activities you saved. Only you can see this list.</p>
      </div>

      {records.length === 0 ? (
        <div className={`${cardClass} space-y-3 p-6`}>
          <p className="font-semibold">You haven&apos;t saved any activities yet.</p>
          <p className="text-ink-muted">Press “Save” on any activity to keep it here and compare it with others.</p>
          <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("primary", "sm")}>
            Explore activities
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            {records.length} saved. Tick “Compare” on 2–4 of them to see them side by side.
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {records.map((record) => (
              <li key={record.activity.id}>
                <ActivityCard
                  record={record}
                  schoolSlug={schoolSlug}
                  timeZone={school.timezone}
                  today={today}
                  actions={
                    <>
                      <CompareToggle id={record.activity.id} name={record.activity.name} />
                      <SaveButton
                        schoolSlug={schoolSlug}
                        activityId={record.activity.id}
                        activityName={record.activity.name}
                        initiallySaved
                        refreshOnChange
                      />
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
