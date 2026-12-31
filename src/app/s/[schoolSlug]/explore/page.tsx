import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { requireArea } from "@/lib/auth/session";
import { listPublishedActivities, loadTaxonomy } from "@/features/activities/queries";
import { loadSavedActivityIds } from "@/features/plans/queries";
import { loadSchoolHours } from "@/features/school-hours/queries";
import { SaveButton } from "@/features/plans/save-button";
import { CompareToggle } from "@/features/compare/compare-selection";
import { ExploreControls } from "@/features/explore/explore-controls";
import { activeFilterCount, categoryCounts, exploreActivities, parseExploreQuery } from "@/lib/activities/directory";
import { todayInZone } from "@/lib/dates/zoned";
import { ActivityCard } from "@/components/activity/activity-card";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Explore activities" };

export default async function ExplorePage({ params, searchParams }: PageProps<"/s/[schoolSlug]/explore">) {
  const { schoolSlug } = await params;
  const query = parseExploreQuery(await searchParams);
  const { school, user } = await requireArea(schoolSlug, "student");
  const [all, taxonomy, saved, schoolHours] = await Promise.all([
    listPublishedActivities(school.id),
    loadTaxonomy(school.id),
    loadSavedActivityIds(school.id, user.id),
    loadSchoolHours(school.id),
  ]);
  const today = todayInZone(school.timezone);
  const results = exploreActivities(all, query, school.timezone, today, schoolHours);
  const counts = categoryCounts(all);
  const filtered = activeFilterCount(query) > 0 || query.q !== "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Explore activities</h1>
        <p className="text-ink-muted">Clubs, teams and more at {school.name}, kept up to date by the staff who run them.</p>
      </div>

      <ExploreControls
        query={query}
        categoryOptions={taxonomy.categories
          .filter((c) => counts.has(c.code))
          .map((c) => ({ value: c.code, label: c.name, colorKey: c.colorKey, count: counts.get(c.code) ?? 0 }))}
        typeOptions={taxonomy.activityTypes.map((t) => ({ value: t.id, label: t.name }))}
      >
      <section aria-labelledby="results-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="results-heading" className="text-lg font-semibold" aria-live="polite">
            {results.length} {results.length === 1 ? "activity" : "activities"}
            {filtered ? ` match${results.length === 1 ? "es" : ""}` : ""}
          </h2>
          {filtered ? (
            <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("ghost", "sm")}>
              Clear search and filters
            </Link>
          ) : null}
        </div>

        {results.length === 0 ? (
          <div className={`${cardClass} space-y-3 p-6`}>
            <p className="font-semibold">{all.length === 0 ? "No activities have been published yet." : "No activities match."}</p>
            {all.length > 0 ? (
              <>
                <p className="text-ink-muted">Try fewer filters or a different word.</p>
                <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("primary", "sm")}>
                  Clear filters
                </Link>
              </>
            ) : (
              <p className="text-ink-muted">Check back soon.</p>
            )}
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.map(({ record }) => (
              <li key={record.activity.id} className="flex">
                <div className="w-full">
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
                          initiallySaved={saved.has(record.activity.id)}
                        />
                      </>
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      </ExploreControls>
    </div>
  );
}
