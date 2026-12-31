import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { uncheckedSource } from "@/lib/activities/page-check";
import { getStep, STEPS } from "@/lib/activities/questionnaire";
import { formatDate } from "@/lib/activities/format";
import { formatWeeklyHours, weeklyHours } from "@/lib/activities/weekly-hours";
import { todayInZone } from "@/lib/dates/zoned";
import { loadEditor, resolveStep } from "@/features/activities/editor-data";
import { EditorsPanel } from "@/features/activities/editors-panel";
import { loadEditors, wasEverPublished } from "@/features/activities/queries";
import { ReviewStep } from "@/features/activities/review-step";
import { StepForm } from "@/features/activities/step-form";
import { PageCheck } from "@/features/activities/page-check";
import { staffPageTitle } from "@/features/activities/page-title";
import { StepNav, stepHref } from "@/features/activities/step-nav";
import { DeleteClub } from "@/features/admin/delete-club";
import { loadMyName } from "@/features/admin/queries";
import { OpenImportNotice } from "@/features/import/open-import-notice";
import { findOpenImport } from "@/features/import/queries";
import { PictureEditor } from "@/features/pictures/picture-editor";
import { EventEditor } from "@/features/scheduling/event-editor";
import { MeetingEditor } from "@/features/scheduling/meeting-editor";
import { JoinAnswer } from "@/components/activity/join-answer";
import { StatusBadge } from "@/components/activity/badges";
import { RequiredTag } from "@/components/forms/required-tag";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";

type Props = PageProps<"/s/[schoolSlug]/staff/activities/[activityId]/edit">;

const openStep = async (searchParams: Props["searchParams"]) => getStep(Number((await searchParams).step)) ?? STEPS[0]!;

/** Every step has its own title: screen readers say it when the page changes. */
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const step = await openStep(searchParams);
  return staffPageTitle(params, (club) => `${step.title}, ${club}`);
}

export default async function EditActivityPage({ params, searchParams }: Props) {
  const { schoolSlug, activityId } = await params;
  const query = await searchParams;
  const { ctx, record, taxonomy, values, completeness } = await loadEditor(schoolSlug, activityId);
  const isAdmin = ctx.role === "ADMIN";
  const [openImport, editors, myName] = isAdmin
    ? await Promise.all([findOpenImport(ctx.school.id, activityId), loadEditors(ctx.school.id, activityId), loadMyName(ctx.user)])
    : [null, null, ""];
  const importHref = openImport ? `/s/${schoolSlug}/admin/import/${openImport.importId}#club-${openImport.itemId}` : null;

  const step = await openStep(searchParams);
  const canDelete = isAdmin && step.kind === "review" && !importHref && !(await wasEverPublished(ctx.school.id, activityId));
  const base = `/s/${schoolSlug}/staff/activities/${activityId}`;
  const editHref = `${base}/edit`;
  const neighbor = (offset: 1 | -1) => (getStep(step.number + offset) ? stepHref(editHref, step.number + offset) : null);
  const prevHref = neighbor(-1);
  const nextHref = neighbor(1);
  const { profile, activity } = record;
  const timeZone = ctx.school.timezone;
  const today = todayInZone(timeZone);
  const hasCountedHours = weeklyHours(record.meetings, record.year) !== null;
  const lastUpdated = profile.updated_at > activity.updatedAt ? profile.updated_at : activity.updatedAt;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link href={`/s/${schoolSlug}/staff/activities`} className="text-sm font-semibold text-brand">
            ← My Activities
          </Link>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{activity.name}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
            <StatusBadge status={profile.status} />
            <span>{record.year.label} school year</span>
            <span>Last updated {formatDate(lastUpdated, timeZone)}</span>
            {isAdmin ? (
              <Link href={`/s/${schoolSlug}/admin/history?club=${activityId}`} className="font-semibold text-brand underline-offset-2 hover:underline">
                History
              </Link>
            ) : null}
          </div>
        </div>
        <Link href={`${base}/preview`} className={buttonClass("secondary")}>
          Preview student page
        </Link>
      </div>

      {importHref ? <OpenImportNotice href={importHref} /> : null}
      {query.welcome ? (
        <Notice tone="success" title={`Welcome! You can edit the page of ${activity.name} now.`}>
          Go through the steps, and add or change what you know. Your answers save by themselves.
        </Notice>
      ) : null}
      {(profile.imported_at || profile.carried_over_at) && !importHref ? (
        <PageCheck schoolSlug={schoolSlug} activityId={activityId} source={uncheckedSource(profile)} yearLabel={record.year.label} />
      ) : null}
      {query.created ? <Notice tone="success">Draft created. Your answers save automatically as you go.</Notice> : null}
      {profile.status === "NEEDS_REVISION" && profile.review_note ? (
        <Notice tone="warning" title="An administrator asked for changes">
          <p className="whitespace-pre-line">{profile.review_note}</p>
        </Notice>
      ) : null}
      {profile.status === "PUBLISHED" ? (
        <Notice tone="info">This activity is published. Changes you save appear to students right away.</Notice>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className="min-w-0 space-y-6">
          <StepNav baseHref={editHref} current={step.number} completeness={completeness} />
          {editors && !importHref ? (
            <EditorsPanel sender={{ schoolSlug, school: ctx.school.name, timeZone, name: myName }} club={{ id: activityId, name: activity.name }} editors={editors} />
          ) : null}
        </aside>

        {/* The links to a step end in #step. The large margin keeps a computer at the top of the page. */}
        <section id="step" tabIndex={-1} aria-labelledby="step-title" className={`${cardClass} min-w-0 scroll-mt-3 space-y-5 p-4 outline-none sm:p-6 lg:scroll-mt-[100vh]`}>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-brand">
              Step {step.number} of {STEPS.length}
            </p>
            <h2 id="step-title" className="text-xl font-bold">
              {step.title}
            </h2>
            <p className="text-ink-muted">{step.intro}</p>
          </div>

          {step.slug === "joining" ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold">What students see right now (based on your saved answers):</p>
              <JoinAnswer record={record} timeZone={timeZone} today={today} />
            </div>
          ) : null}

          {step.kind === "schedule" ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold">
                  Meeting schedule
                  <RequiredTag />
                </h3>
                <p className="text-sm text-ink-muted">Add at least one meeting time, or describe the schedule in the box below.</p>
              </div>
              <MeetingEditor
                schoolSlug={schoolSlug}
                activityId={activityId}
                meetings={record.meetings}
                yearStart={record.year.startDate}
                yearEnd={record.year.endDate}
              />
              <div className="rounded-lg border border-line bg-canvas px-4 py-3 text-sm">
                <p>
                  Hours per week: <strong>{hasCountedHours ? formatWeeklyHours(record.meetings, record.year) : "not known yet"}</strong>
                </p>
                <p className="text-ink-muted">Worked out from the meeting times above. A meeting counts once it has a start and an end time.</p>
              </div>
            </div>
          ) : null}

          {step.kind === "form" || step.kind === "schedule" ? (
            <StepForm
              key={step.number}
              schoolSlug={schoolSlug}
              activityId={activityId}
              step={resolveStep(step, taxonomy)}
              dynamic={{ activityTypeIds: taxonomy.activityTypes.map((t) => t.id), categoryIds: taxonomy.categories.map((c) => c.id) }}
              defaultValues={values}
              isPublished={profile.status === "PUBLISHED"}
              prevHref={prevHref}
              nextHref={nextHref}
            >
              {step.slug === "about" ? (
                <PictureEditor schoolSlug={schoolSlug} activityId={activityId} activityName={activity.name} picture={activity.picture} />
              ) : null}
            </StepForm>
          ) : null}

          {step.kind === "events" ? (
            <div className="space-y-4">
              <EventEditor schoolSlug={schoolSlug} activityId={activityId} events={record.events} timeZone={timeZone} today={today} />
              <div className="flex gap-3 border-t border-line pt-5">
                {prevHref ? (
                  <Link href={prevHref} className={buttonClass("secondary")}>
                    Back
                  </Link>
                ) : null}
                {nextHref ? (
                  <Link href={nextHref} className={buttonClass("primary")}>
                    Continue
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {step.kind === "review" ? (
            <ReviewStep
              schoolSlug={schoolSlug}
              activityId={activityId}
              profile={profile}
              completeness={completeness}
              timeZone={timeZone}
              isAdmin={isAdmin}
              requireReview={ctx.school.requireReview}
              importHref={importHref}
            />
          ) : null}
          {canDelete ? <DeleteClub schoolSlug={schoolSlug} activityId={activityId} name={activity.name} /> : null}
        </section>
      </div>
    </div>
  );
}
