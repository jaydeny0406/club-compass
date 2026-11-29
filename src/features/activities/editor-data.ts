import "server-only";
import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth/session";
import { computeCompleteness, type ExtraAnswer } from "@/lib/activities/completeness";
import { MEETING_SCHEDULE_LABEL, STEPS, type StepDef } from "@/lib/activities/questionnaire";
import { toFormValues, type ActivityRecord } from "@/lib/activities/records";
import { loadEditableRecord, loadTaxonomy, type Taxonomy } from "./queries";

/**
 * Answers that are rows rather than form fields. A schedule (a meeting time or schedule notes) is
 * required to publish, mirroring private.profile_missing_fields(); events are optional.
 */
export function extraAnswers(record: ActivityRecord): ExtraAnswer[] {
  return [
    {
      step: 3,
      answered: record.meetings.length > 0 || Boolean(record.profile.schedule_notes?.trim()),
      required: { key: "meeting_schedule", label: MEETING_SCHEDULE_LABEL },
    },
    { step: 4, answered: record.events.length > 0 },
  ];
}

/** Fills taxonomy-driven options so a step can be sent to the client form. */
export function resolveStep(step: StepDef, taxonomy: Taxonomy): StepDef {
  return {
    ...step,
    fields: step.fields.map((field) =>
      field.optionsFrom === "activityTypes"
        ? { ...field, options: taxonomy.activityTypes.map((t) => ({ value: t.id, label: t.name })) }
        : field.optionsFrom === "categories"
          ? { ...field, options: taxonomy.categories.map((c) => ({ value: c.id, label: c.name })) }
          : field,
    ),
  };
}

/** Everything an editor page needs, or 404 when the user can't edit this activity. */
export async function loadEditor(schoolSlug: string, activityId: string) {
  const ctx = await requireArea(schoolSlug, "staff");
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) notFound();
  const taxonomy = await loadTaxonomy(ctx.school.id);
  const values = toFormValues(record);
  const completeness = computeCompleteness(values, extraAnswers(record));
  return { ctx, record, taxonomy, values, completeness, steps: STEPS };
}
