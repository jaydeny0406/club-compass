import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { listPublishedActivities } from "@/features/activities/queries";
import { loadMyInterests } from "@/features/interest/queries";
import { loadSavedActivityIds } from "@/features/plans/queries";
import { SaveButton } from "@/features/plans/save-button";
import { CompareToggle } from "@/features/compare/compare-selection";
import type { ActivityRecord } from "@/lib/activities/records";
import { todayInZone } from "@/lib/dates/zoned";
import { ActivityCard } from "@/components/activity/activity-card";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Saved Activities" };

export default async function SavedActivitiesPage({ params }: PageProps<"/s/[schoolSlug]/saved">) {
  const { schoolSlug } = await params;
  const { school, user, role } = await requireArea(schoolSlug, "student");
  const [all, saved, interests] = await Promise.all([
    listPublishedActivities(school.id),
    loadSavedActivityIds(school.id, user.id),
    role === "STUDENT" ? loadMyInterests(school.id, user.id) : [],
  ]);
  const today = todayInZone(school.timezone);
  // Newest first in both lists; activities that were unpublished since are left out.
  const byId = new Map(all.map((r) => [r.activity.id, r]));
  const interested = interests.flatMap((i) => byId.get(i.activityId) ?? []);
  // Every club is on this page once: in the top list its star shows that it is saved too.
  const savedOnly = [...saved].flatMap((id) => byId.get(id) ?? []).filter((r) => !interested.includes(r));

  const cards = (records: ActivityRecord[]) => (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {records.map((record) => (
        <li key={record.activity.id}>
          <ActivityCard
            record={record}
            schoolSlug={schoolSlug}
            timeZone={school.timezone}
            today={today}
            titleAs="h3"
            actions={
              <>
                <CompareToggle id={record.activity.id} name={record.activity.name} />
                <SaveButton
                  schoolSlug={schoolSlug}
                  activityId={record.activity.id}
                  activityName={record.activity.name}
                  initiallySaved={saved.has(record.activity.id)}
                  refreshOnChange
                />
              </>
            }
          />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Saved Activities</h1>
        {interested.length + savedOnly.length > 0 ? (
          <p className="text-ink-muted">
            Tick “Compare” on 2–4 activities to see them side by side.
            {role === "STUDENT" ? (
              <>
                {" "}
                Their meeting times are on{" "}
                <Link href={`/s/${schoolSlug}/calendar`} className="font-medium text-brand underline underline-offset-2 hover:no-underline">
                  your calendar
                </Link>
                .
              </>
            ) : null}
          </p>
        ) : null}
      </div>

      {interested.length > 0 ? (
        <section aria-labelledby="interested" className="space-y-3">
          <div>
            <h2 id="interested" className="text-xl font-bold">
              You’re interested <span className="text-base font-medium text-ink-muted">({interested.length})</span>
            </h2>
            <p className="text-ink-muted">The teachers of these clubs can see the details you sent. Open a club to change them, or if you’re no longer interested.</p>
          </div>
          {cards(interested)}
        </section>
      ) : null}

      <section aria-labelledby="saved" className="space-y-3">
        <div>
          <h2 id="saved" className="text-xl font-bold">
            Saved <span className="text-base font-medium text-ink-muted">({savedOnly.length})</span>
          </h2>
          <p className="text-ink-muted">Activities to look at later. Only you can see this list.</p>
        </div>
        {savedOnly.length > 0 ? (
          cards(savedOnly)
        ) : (
          <div className={`${cardClass} space-y-3 p-6`}>
            <p className="font-semibold">{saved.size > 0 && interested.length > 0 ? "Everything you saved is in the list above." : "You haven't saved any activities yet."}</p>
            <p className="text-ink-muted">Press “Save” on any activity to keep it here and compare it with others.</p>
            <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("primary", "sm")}>
              Explore activities
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
