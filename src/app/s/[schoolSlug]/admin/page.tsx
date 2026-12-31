import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listSchoolActivities } from "@/features/activities/queries";
import { findUnfinishedImport } from "@/features/import/queries";
import { loadSchoolHours } from "@/features/school-hours/queries";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { adminFilterHref, findAdminFilter } from "@/features/admin/activity-filters";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome({ params }: PageProps<"/s/[schoolSlug]/admin">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const supabase = await createSupabaseServerClient();
  const [{ data: members }, everything, unfinished, hours] = await Promise.all([
    supabase.from("school_memberships").select("role").eq("school_id", school.id).eq("is_active", true),
    listSchoolActivities(school.id),
    findUnfinishedImport(school.id),
    loadSchoolHours(school.id),
  ]);
  const activities = everything.filter((a) => !a.inOpenImport);
  const byRole = (role: string) => (members ?? []).filter((m) => m.role === role).length;
  const statKeys = ["all", "published", "review", "changes", "draft", "not-started", "unassigned"];
  const stats = statKeys.map((key) => {
    const filter = findAdminFilter(key);
    return { key, label: key === "all" ? "Total activities" : filter.label, value: activities.filter(filter.matches).length };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
        <Link href={adminFilterHref(schoolSlug, "all")} className={buttonClass("primary")}>
          All activities
        </Link>
      </div>
      <section aria-labelledby="activity-stats" className="space-y-3">
        <h2 id="activity-stats" className="text-lg font-semibold">
          Activities this year
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((stat) => (
            <li key={stat.key}>
              <Link href={adminFilterHref(schoolSlug, stat.key)} className={`${cardClass} block p-4 hover:border-brand`}>
                <span className="block text-sm text-ink-muted">{stat.label}</span>
                <span className="block text-3xl font-bold">{stat.value}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="import-clubs" className={`${cardClass} flex flex-wrap items-center justify-between gap-4 p-5`}>
        <div className="max-w-prose space-y-1">
          <h2 id="import-clubs" className="text-lg font-semibold">
            Import clubs from a document
          </h2>
          <p className="text-sm text-ink-muted">
            {unfinished
              ? `“${unfinished.fileName}” isn’t finished yet.`
              : "Does your school already have a club directory? Upload the document or spreadsheet, and each club gets a page with everything it says."}
          </p>
        </div>
        <Link href={unfinished ? `/s/${schoolSlug}/admin/import/${unfinished.id}` : `/s/${schoolSlug}/admin/import`} className={buttonClass("secondary")}>
          {unfinished ? "Continue the import" : "Import clubs"}
        </Link>
      </section>
      <section aria-labelledby="school-hours" className={`${cardClass} flex flex-wrap items-center justify-between gap-4 p-5`}>
        <div className="max-w-prose space-y-1">
          <h2 id="school-hours" className="text-lg font-semibold">
            School hours and days off
          </h2>
          <p className="text-sm text-ink-muted">
            {hours.length > 0
              ? "They fill in every student’s calendar. Add the days off before each school year."
              : "Not entered yet. Once you add them, every student’s calendar shows when there is school."}
          </p>
        </div>
        <Link href={`/s/${schoolSlug}/admin/school-hours`} className={buttonClass(hours.length > 0 ? "secondary" : "primary")}>
          {hours.length > 0 ? "Change school hours" : "Enter school hours"}
        </Link>
      </section>
      <section aria-labelledby="people-stats" className="space-y-3">
        <h2 id="people-stats" className="text-lg font-semibold">
          People
        </h2>
        <dl className="grid grid-cols-3 gap-3">
          {(
            [
              ["Students", byRole("STUDENT")],
              ["Staff", byRole("STAFF")],
              ["Admins", byRole("ADMIN")],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className={`${cardClass} p-4`}>
              <dt className="text-sm text-ink-muted">{label}</dt>
              <dd className="text-3xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
