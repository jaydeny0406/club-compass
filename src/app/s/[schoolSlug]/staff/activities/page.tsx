import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import clsx from "clsx";
import { requireArea } from "@/lib/auth/session";
import { listMyActivities } from "@/features/activities/queries";
import { formatDate } from "@/lib/activities/format";
import { STAFF_GROUPS, staffGroupFor, type StaffGroupKey } from "@/lib/activities/lifecycle";
import type { Unchecked } from "@/lib/activities/page-check";
import { CategoryChip, Pill, StatusBadge } from "@/components/activity/badges";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "My Activities" };

/** Each group has its own color so drafts stand out from what students can already see. */
const GROUP_STYLE: Record<StaffGroupKey, { dot: string; heading: string; band: string }> = {
  drafts: { dot: "bg-warning", heading: "text-warning-ink", band: "border-warning/40 bg-warning-soft" },
  review: { dot: "bg-brand", heading: "text-brand-strong", band: "border-brand/30 bg-brand-soft" },
  published: { dot: "bg-success", heading: "text-success-ink", band: "border-success/30 bg-success-soft" },
  inactive: { dot: "bg-cat-other", heading: "text-cat-other", band: "border-cat-other/30 bg-cat-other-soft" },
};

const UNCHECKED_TEXT: Record<Unchecked, string> = {
  LAST_YEAR: "Still last school year’s information. Please check it.",
  DOCUMENT: "Filled in from a school document. Please check it.",
};

export default async function MyActivitiesPage({ params, searchParams }: PageProps<"/s/[schoolSlug]/staff/activities">) {
  const { schoolSlug } = await params;
  const { welcome } = await searchParams;
  const ctx = await requireArea(schoolSlug, "staff");
  const activities = await listMyActivities(ctx.school.id, ctx.user.id);
  const canCreate = ctx.role === "ADMIN" || ctx.school.staffCanCreateActivities;
  const groups = STAFF_GROUPS.map((g) => ({ ...g, items: activities.filter((a) => staffGroupFor(a.status) === g.key) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="space-y-8">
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

      {welcome && activities.length > 0 ? (
        <Notice tone="success" title="Welcome! You can edit these pages now.">
          Press Edit on each one, and add or change what you know.
        </Notice>
      ) : null}

      {activities.length === 0 ? (
        <div className={`${cardClass} p-6 text-ink-muted`}>
          You aren&apos;t maintaining any activities yet.{" "}
          {canCreate ? "Add one, or ask your administrator to assign you." : "Ask your administrator to assign you."}
        </div>
      ) : (
        groups.map((group) => {
          const style = GROUP_STYLE[group.key];
          return (
            <section key={group.key} aria-labelledby={`group-${group.key}`} className="space-y-3" data-group={group.key}>
              <div>
                <h2 id={`group-${group.key}`} className={clsx("flex items-center gap-2 text-xl font-bold", style.heading)}>
                  <span aria-hidden="true" className={clsx("size-3 rounded-full", style.dot)} />
                  {group.title}
                  <span className="text-base font-medium text-ink-muted">({group.items.length})</span>
                </h2>
                <p className="text-sm text-ink-muted">{group.description}</p>
              </div>
              <ul className="grid gap-3 md:grid-cols-2">
                {group.items.map((a) => (
                  <li key={a.id} className={clsx(cardClass, "flex flex-col overflow-hidden")}>
                    <div className={clsx("flex flex-wrap items-start justify-between gap-2 border-b px-5 py-3", style.band)}>
                      <h3 className="text-xl font-bold leading-snug text-ink">{a.name}</h3>
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="flex flex-1 flex-col gap-3 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        {a.primaryCategory ? <CategoryChip name={a.primaryCategory.name} colorKey={a.primaryCategory.colorKey} /> : null}
                        <span className="text-sm text-ink-muted">
                          {a.typeName} · Updated {formatDate(a.updatedAt, ctx.school.timezone)}
                        </span>
                      </div>
                      {a.unchecked || a.lacksEndTime ? (
                        <ul className="space-y-1 text-sm">
                          {a.unchecked ? (
                            <li>
                              <Link href={`/s/${schoolSlug}/staff/activities/${a.id}/edit?step=1`} className="font-semibold text-warning underline-offset-2 hover:underline">
                                {UNCHECKED_TEXT[a.unchecked]}
                              </Link>
                            </li>
                          ) : null}
                          {a.lacksEndTime ? (
                            <li>
                              <Link href={`/s/${schoolSlug}/staff/activities/${a.id}/edit?step=3`} className="font-semibold text-warning underline-offset-2 hover:underline">
                                Add when your meetings end.
                              </Link>
                            </li>
                          ) : null}
                        </ul>
                      ) : null}
                      {a.status === "PUBLISHED" || a.interested > 0 ? (
                        <Link
                          href={`/s/${schoolSlug}/staff/activities/${a.id}/interested`}
                          className="flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold hover:bg-brand-soft"
                        >
                          <Icon name="hand" className="text-brand" />
                          {a.interested} interested {a.interested === 1 ? "student" : "students"}
                          <span className="sr-only"> in {a.name}</span>
                          {a.toAdd > 0 ? <Pill tone="warning">{a.toAdd} to add</Pill> : null}
                          <span aria-hidden="true" className="ml-auto">
                            →
                          </span>
                        </Link>
                      ) : null}
                      <div className="mt-auto flex flex-wrap gap-2">
                        <Link href={`/s/${schoolSlug}/staff/activities/${a.id}/edit?step=1`} className={buttonClass("primary", "sm")}>
                          Edit <span className="sr-only">{a.name}</span>
                        </Link>
                        <Link href={`/s/${schoolSlug}/staff/activities/${a.id}/preview`} className={buttonClass("secondary", "sm")}>
                          Preview <span className="sr-only">{a.name}</span>
                        </Link>
                        {a.hasPicture ? null : (
                          <Link href={`/s/${schoolSlug}/staff/activities/${a.id}/edit?step=2#picture`} className={buttonClass("ghost", "sm")}>
                            <Icon name="picture" />
                            Add a picture <span className="sr-only">of {a.name}</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
