import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { requireArea } from "@/lib/auth/session";
import { listSchoolActivities } from "@/features/activities/queries";
import { STATUS_LABEL, type ProfileStatus } from "@/lib/activities/catalog";
import { formatDate } from "@/lib/activities/format";
import { CategoryChip, StatusBadge } from "@/components/activity/badges";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "All activities" };

const FILTERS: (ProfileStatus | "ALL")[] = ["ALL", "SUBMITTED", "NEEDS_REVISION", "DRAFT", "SETUP", "PUBLISHED", "INACTIVE"];

export default async function AdminActivitiesPage({ params, searchParams }: PageProps<"/s/[schoolSlug]/admin/activities">) {
  const { schoolSlug } = await params;
  const { status } = await searchParams;
  const ctx = await requireArea(schoolSlug, "admin");
  const all = await listSchoolActivities(ctx.school.id);
  const filter = (typeof status === "string" && (FILTERS as string[]).includes(status) ? status : "ALL") as ProfileStatus | "ALL";
  const rows = filter === "ALL" ? all : all.filter((a) => a.status === filter);
  const base = `/s/${schoolSlug}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">All activities</h1>
        <Link href={`${base}/staff/activities/new`} className={buttonClass("primary")}>
          Add an activity
        </Link>
      </div>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const count = f === "ALL" ? all.length : all.filter((a) => a.status === f).length;
          return (
            <Link
              key={f}
              href={f === "ALL" ? `${base}/admin/activities` : `${base}/admin/activities?status=${f}`}
              aria-current={f === filter ? "page" : undefined}
              className={clsx(buttonClass(f === filter ? "primary" : "secondary", "sm"))}
            >
              {f === "ALL" ? "All" : STATUS_LABEL[f]} ({count})
            </Link>
          );
        })}
      </nav>

      <div className={`${cardClass} overflow-x-auto`}>
        <table className="w-full min-w-[48rem] text-left text-sm">
          <caption className="sr-only">Activities and their profile status</caption>
          <thead className="border-b border-line bg-canvas text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Activity</th>
              <th scope="col" className="px-4 py-3 font-semibold">Category</th>
              <th scope="col" className="px-4 py-3 font-semibold">Maintained by</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold">Last updated</th>
              <th scope="col" className="px-4 py-3 font-semibold">Last verified</th>
              <th scope="col" className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-ink-muted">
                  No activities with this status.
                </td>
              </tr>
            ) : (
              rows.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{a.name}</span>
                    <span className="block text-ink-muted">{a.typeName}</span>
                  </td>
                  <td className="px-4 py-3">{a.primaryCategory ? <CategoryChip name={a.primaryCategory.name} colorKey={a.primaryCategory.colorKey} /> : "—"}</td>
                  <td className="px-4 py-3">{a.maintainers.length ? a.maintainers.join(", ") : <span className="font-semibold text-warning">No one assigned</span>}</td>
                  <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-3">{formatDate(a.updatedAt, ctx.school.timezone)}</td>
                  <td className="px-4 py-3">{a.lastVerifiedAt ? formatDate(a.lastVerifiedAt, ctx.school.timezone) : "Never"}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Link href={`${base}/staff/activities/${a.id}/preview`} className={buttonClass(a.status === "SUBMITTED" ? "primary" : "secondary", "sm")}>
                        {a.status === "SUBMITTED" ? "Review" : "View"} <span className="sr-only">{a.name}</span>
                      </Link>
                      <Link href={`${base}/staff/activities/${a.id}/edit?step=1`} className={buttonClass("ghost", "sm")}>
                        Edit <span className="sr-only">{a.name}</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
