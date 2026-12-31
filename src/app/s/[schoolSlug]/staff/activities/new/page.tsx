import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { requireArea } from "@/lib/auth/session";
import { loadCurrentYear, loadTaxonomy } from "@/features/activities/queries";
import { CreateActivityForm } from "@/features/activities/create-form";
import { YearFirstNotice } from "@/features/admin/year-first-notice";
import { Notice } from "@/components/ui/notice";
import { cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "New activity" };

export default async function NewActivityPage({ params }: PageProps<"/s/[schoolSlug]/staff/activities/new">) {
  const { schoolSlug } = await params;
  const ctx = await requireArea(schoolSlug, "staff");
  const canCreate = ctx.role === "ADMIN" || ctx.school.staffCanCreateActivities;
  const [taxonomy, year] = await Promise.all([loadTaxonomy(ctx.school.id), loadCurrentYear(ctx.school.id)]);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href={`/s/${schoolSlug}/staff/activities`} className="text-sm font-semibold text-brand">
        ← My Activities
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">Add an activity</h1>
      {!canCreate ? (
        <Notice tone="info" title="New activities are set up by your school's administrator">
          Ask the activities office to create the activity and assign you to it.
        </Notice>
      ) : year === null ? (
        <YearFirstNotice schoolSlug={schoolSlug} isAdmin={ctx.role === "ADMIN"} />
      ) : (
        <section className={`${cardClass} space-y-4 p-6`}>
          <p className="text-ink-muted">Start with the basics. You&apos;ll fill in the rest step by step, and you can stop and come back any time.</p>
          <CreateActivityForm schoolSlug={schoolSlug} activityTypes={taxonomy.activityTypes} categories={taxonomy.categories} />
        </section>
      )}
    </div>
  );
}
