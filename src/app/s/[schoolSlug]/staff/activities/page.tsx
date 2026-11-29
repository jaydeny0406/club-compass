import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { listMyActivities } from "@/features/activities/queries";
import { formatDate } from "@/lib/activities/format";
import { CategoryChip, StatusBadge } from "@/components/activity/badges";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "My Activities" };

export default async function MyActivitiesPage({ params }: PageProps<"/s/[schoolSlug]/staff/activities">) {
  const { schoolSlug } = await params;
  const ctx = await requireArea(schoolSlug, "staff");
  const activities = await listMyActivities(ctx.school.id, ctx.user.id);
  const canCreate = ctx.role === "ADMIN" || ctx.school.staffCanCreateActivities;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Activities</h1>
          <p className="text-ink-muted">Activities you keep up to date for students.</p>
        </div>
        {canCreate ? (
          <Link href={`/s/${schoolSlug}/staff/activities/new`} className={buttonClass("primary")}>
            Add an activity
          </Link>
        ) : null}
      </div>

      {activities.length === 0 ? (
        <div className={`${cardClass} p-6 text-ink-muted`}>
          You aren&apos;t maintaining any activities yet.{" "}
          {canCreate ? "Add one, or ask your administrator to assign you." : "Ask your administrator to assign you."}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {activities.map((a) => (
            <li key={a.id} className={`${cardClass} flex flex-col gap-3 p-5`}>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={a.status} />
                {a.primaryCategory ? <CategoryChip name={a.primaryCategory.name} colorKey={a.primaryCategory.colorKey} /> : null}
              </div>
              <div>
                <h2 className="text-lg font-semibold">{a.name}</h2>
                <p className="text-sm text-ink-muted">
                  {a.typeName} · Updated {formatDate(a.updatedAt, ctx.school.timezone)}
                </p>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Link href={`/s/${schoolSlug}/staff/activities/${a.id}/edit?step=1`} className={buttonClass("primary", "sm")}>
                  Edit <span className="sr-only">{a.name}</span>
                </Link>
                <Link href={`/s/${schoolSlug}/staff/activities/${a.id}/preview`} className={buttonClass("secondary", "sm")}>
                  Preview <span className="sr-only">{a.name}</span>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
