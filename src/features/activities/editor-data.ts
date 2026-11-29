import "server-only";
import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth/session";
import { computeCompleteness, type ExtraCheck } from "@/lib/activities/completeness";
import { STEPS, type StepDef } from "@/lib/activities/questionnaire";
import { toFormValues, type ActivityRecord } from "@/lib/activities/records";
import { loadEditableRecord, loadTaxonomy, type Taxonomy } from "./queries";

/** Publish requirements that are not single questionnaire fields (mirrors the database). */
export async function extraChecks(record: ActivityRecord): Promise<ExtraCheck[]> {
  return [
    {
      key: "meeting_schedule",
      label: "Meeting schedule (add a meeting time, or explain the schedule in the notes)",
      step: 5,
      done: record.meetings.length > 0 || Boolean(record.profile.schedule_notes?.trim()),
    },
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
  const [taxonomy, extras] = await Promise.all([loadTaxonomy(ctx.school.id), extraChecks(record)]);
  const values = toFormValues(record);
  const completeness = computeCompleteness(values, extras);
  return { ctx, record, taxonomy, values, completeness, steps: STEPS };
}
