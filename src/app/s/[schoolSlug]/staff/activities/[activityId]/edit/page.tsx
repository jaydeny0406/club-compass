import type { Metadata } from "next";
import Link from "next/link";
import { getStep, STEPS } from "@/lib/activities/questionnaire";
import { formatDate } from "@/lib/activities/format";
import { loadEditor, resolveStep } from "@/features/activities/editor-data";
import { StepForm } from "@/features/activities/step-form";
import { StepNav } from "@/features/activities/step-nav";
import { StatusActions } from "@/features/activities/status-actions";
import { StatusBadge } from "@/components/activity/badges";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { JoinAnswer } from "@/components/activity/schedule-view";
import { MeetingEditor } from "@/features/scheduling/meeting-editor";
import { EventEditor } from "@/features/scheduling/event-editor";
import { todayInZone } from "@/lib/dates/zoned";

export const metadata: Metadata = { title: "Edit activity" };

export default async function EditActivityPage({ params, searchParams }: PageProps<"/s/[schoolSlug]/staff/activities/[activityId]/edit">) {
  const { schoolSlug, activityId } = await params;
  const query = await searchParams;
  const { ctx, record, taxonomy, values, completeness } = await loadEditor(schoolSlug, activityId);

  const requested = Number(typeof query.step === "string" ? query.step : "1");
  const step = getStep(Number.isInteger(requested) ? requested : 1) ?? STEPS[0]!;
  const base = `/s/${schoolSlug}/staff/activities/${activityId}`;
  const editHref = `${base}/edit`;
  const prev = STEPS.find((s) => s.number === step.number - 1);
  const next = STEPS.find((s) => s.number === step.number + 1);
  const { profile, activity } = record;
  const today = todayInZone(ctx.school.timezone);
  const dynamic = { activityTypeIds: taxonomy.activityTypes.map((t) => t.id), categoryIds: taxonomy.categories.map((c) => c.id) };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link href={`/s/${schoolSlug}/staff/activities`} className="text-sm font-semibold text-brand">
            ← My Activities
          </Link>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{activity.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <StatusBadge status={profile.status} />
            <span>{record.year.label} school year</span>
            <span aria-hidden="true">·</span>
            <span>Last updated {formatDate(profile.updated_at > activity.updatedAt ? profile.updated_at : activity.updatedAt, ctx.school.timezone)}</span>
          </div>
        </div>
        <Link href={`${base}/preview`} className={buttonClass("secondary")}>
          Preview student page
        </Link>
      </div>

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
        <aside className="min-w-0">
          <StepNav baseHref={editHref} current={step.number} completeness={completeness} />
        </aside>

        <section aria-labelledby="step-title" className={`${cardClass} min-w-0 space-y-5 p-4 sm:p-6`}>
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
              <JoinAnswer record={record} timeZone={ctx.school.timezone} today={today} />
            </div>
          ) : null}

          {step.kind === "schedule" ? (
            <div className="space-y-6">
              <MeetingEditor
                schoolSlug={schoolSlug}
                activityId={activityId}
                meetings={record.meetings}
                yearStart={record.year.startDate}
                yearEnd={record.year.endDate}
              />
              <hr className="border-line" />
            </div>
          ) : null}

          {step.kind === "form" || step.kind === "schedule" ? (
            <StepForm
              key={step.number}
              schoolSlug={schoolSlug}
              activityId={activityId}
              step={resolveStep(step, taxonomy)}
              dynamic={dynamic}
              defaultValues={values}
              isPublished={profile.status === "PUBLISHED"}
              prevHref={prev ? `${editHref}?step=${prev.number}` : null}
              nextHref={next ? `${editHref}?step=${next.number}` : null}
            />
          ) : null}

          {step.kind === "events" ? (
            <div className="space-y-4">
              <EventEditor schoolSlug={schoolSlug} activityId={activityId} events={record.events} timeZone={ctx.school.timezone} today={today} />
              <div className="flex gap-3 border-t border-line pt-5">
                {prev ? (
                  <Link href={`${editHref}?step=${prev.number}`} className={buttonClass("secondary")}>
                    Back
                  </Link>
                ) : null}
                {next ? (
                  <Link href={`${editHref}?step=${next.number}`} className={buttonClass("primary")}>
                    Continue
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {step.kind === "review" ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <h3 className="font-semibold">
                  {completeness.missing.length === 0
                    ? "All required answers are complete."
                    : `${completeness.missing.length} required ${completeness.missing.length === 1 ? "answer is" : "answers are"} missing`}
                </h3>
                {completeness.missing.length > 0 ? (
                  <ul className="space-y-1">
                    {completeness.missing.map((m) => (
                      <li key={m.key}>
                        <Link href={`${editHref}?step=${m.step}`} className="text-brand underline">
                          Step {m.step}: {m.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <p>
                <Link href={`${base}/preview`} className="font-semibold text-brand underline">
                  Preview exactly what students will see
                </Link>
              </p>
              <dl className="grid gap-2 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-ink-muted">Submitted</dt>
                  <dd>{profile.submitted_at ? formatDate(profile.submitted_at, ctx.school.timezone) : "Not yet"}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">First published</dt>
                  <dd>{profile.published_at ? formatDate(profile.published_at, ctx.school.timezone) : "Not yet"}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Last confirmed up to date</dt>
                  <dd>{profile.last_verified_at ? formatDate(profile.last_verified_at, ctx.school.timezone) : "Not yet"}</dd>
                </div>
              </dl>
              <StatusActions
                schoolSlug={schoolSlug}
                activityId={activityId}
                status={profile.status}
                isAdmin={ctx.role === "ADMIN"}
                requireReview={ctx.school.requireReview}
                canSubmit={completeness.missing.length === 0}
              />
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
