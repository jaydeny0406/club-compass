import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listSchoolActivities } from "@/features/activities/queries";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome({ params }: PageProps<"/s/[schoolSlug]/admin">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const supabase = await createSupabaseServerClient();
  const [{ data: members }, activities] = await Promise.all([
    supabase.from("school_memberships").select("role").eq("school_id", school.id).eq("is_active", true),
    listSchoolActivities(school.id),
  ]);
  const byRole = (role: string) => (members ?? []).filter((m) => m.role === role).length;
  const byStatus = (...s: string[]) => activities.filter((a) => s.includes(a.status)).length;
  const base = `/s/${schoolSlug}/admin/activities`;

  const stats: [string, number, string][] = [
    ["Total activities", activities.length, base],
    ["Published", byStatus("PUBLISHED"), `${base}?status=PUBLISHED`],
    ["Waiting for review", byStatus("SUBMITTED"), `${base}?status=SUBMITTED`],
    ["Needs changes", byStatus("NEEDS_REVISION"), `${base}?status=NEEDS_REVISION`],
    ["Drafts", byStatus("DRAFT"), `${base}?status=DRAFT`],
    ["Not started", byStatus("SETUP", "STAFF_ASSIGNED", "INVITED"), `${base}?status=SETUP`],
    ["No staff assigned", activities.filter((a) => a.maintainers.length === 0).length, base],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
        <Link href={base} className={buttonClass("primary")}>
          All activities
        </Link>
      </div>
      <section aria-labelledby="activity-stats" className="space-y-3">
        <h2 id="activity-stats" className="text-lg font-semibold">
          Activities this year
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([label, value, href]) => (
            <li key={label}>
              <Link href={href} className={`${cardClass} block p-4 hover:border-brand`}>
                <span className="block text-sm text-ink-muted">{label}</span>
                <span className="block text-3xl font-bold">{value}</span>
              </Link>
            </li>
          ))}
        </ul>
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
