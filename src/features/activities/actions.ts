"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStep } from "@/lib/activities/questionnaire";
import { parseStep, splitForDatabase } from "@/lib/validation/activity";
import { describeDatabaseError } from "@/lib/activities/errors";
import type { ProfileStatus } from "@/lib/activities/catalog";
import { isStatusAction, STATUS_ACTION_TARGET, type StatusAction } from "@/lib/activities/lifecycle";
import { loadEditableRecord, loadTaxonomy } from "./queries";

const NOT_SAVED = "You don't have permission to change this activity.";

export type ActionResult = { ok: true; savedAt: string; message?: string } | { ok: false; message: string; errors?: Record<string, string> };

function revalidateActivity(schoolSlug: string, activitySlug?: string) {
  revalidatePath(`/s/${schoolSlug}/staff`, "layout");
  revalidatePath(`/s/${schoolSlug}/admin`, "layout");
  revalidatePath(`/s/${schoolSlug}/explore`);
  if (activitySlug) revalidatePath(`/s/${schoolSlug}/activities/${activitySlug}`);
}

// ------------------------------------------------------------------------------------------------
// Create
// ------------------------------------------------------------------------------------------------
export type CreateActivityState = { message?: string; errors?: Record<string, string> };

const createSchema = z.object({
  name: z.string().trim().min(2, "Enter the activity name.").max(120, "Keep the name under 120 characters."),
  activity_type_id: z.uuid("Choose a format."),
  primary_category_id: z.uuid("Choose a main category."),
});

export async function createActivityAction(
  schoolSlug: string,
  _prev: CreateActivityState,
  formData: FormData,
): Promise<CreateActivityState> {
  const ctx = await requireArea(schoolSlug, "staff");
  const parsed = createSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return { errors };
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_activity_draft", {
    p_school_id: ctx.school.id,
    p_name: parsed.data.name,
    p_activity_type_id: parsed.data.activity_type_id,
    p_primary_category_id: parsed.data.primary_category_id,
  });
  if (error || !data) return { message: describeDatabaseError(error) };
  revalidateActivity(schoolSlug);
  redirect(`/s/${schoolSlug}/staff/activities/${data}/edit?step=1&created=1`);
}

// ------------------------------------------------------------------------------------------------
// Save one questionnaire step (autosave and "Save draft")
// ------------------------------------------------------------------------------------------------
export async function saveActivityStepAction(
  schoolSlug: string,
  activityId: string,
  stepNumber: number,
  values: Record<string, unknown>,
  /** Which answers are new. The others aren't saved, because someone else may have changed them meanwhile. */
  changed?: string[],
): Promise<ActionResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (typeof values !== "object" || values === null) return { ok: false, message: "Nothing to save." };
  const step = getStep(stepNumber);
  if (!step || step.fields.length === 0) return { ok: false, message: "That step can't be saved here." };

  const record = await loadEditableRecord(ctx, activityId);
  if (!record) return { ok: false, message: "You don't have access to this activity." };

  const taxonomy = await loadTaxonomy(ctx.school.id);
  const parsed = parseStep(step, values, {
    activityTypeIds: taxonomy.activityTypes.map((t) => t.id),
    categoryIds: taxonomy.categories.map((c) => c.id),
  });
  if (!parsed.ok) return { ok: false, message: "Please fix the highlighted answers.", errors: parsed.errors };

  const { activity, profile, categories } = splitForDatabase(step, parsed.data, Array.isArray(changed) ? changed : undefined);
  const supabase = await createSupabaseServerClient();

  if (Object.keys(activity).length > 0) {
    const { data, error } = await supabase.from("activities").update(activity as never).eq("id", activityId).select("id");
    if (error) return { ok: false, message: describeDatabaseError(error) };
    if (!data?.length) return { ok: false, message: NOT_SAVED };
  }
  if (categories && categories.primary) {
    const { error } = await supabase.rpc("set_activity_categories", {
      p_activity_id: activityId,
      p_primary_category_id: categories.primary,
      p_additional_category_ids: categories.additional,
    });
    if (error) return { ok: false, message: describeDatabaseError(error) };
  }
  // Saving anything on a not-yet-started profile moves it to DRAFT.
  if (["SETUP", "STAFF_ASSIGNED", "INVITED"].includes(record.profile.status)) profile.status = "DRAFT";
  if (Object.keys(profile).length > 0) {
    const { data, error } = await supabase
      .from("activity_profiles")
      .update(profile as never)
      .eq("id", record.profile.id)
      .select("id");
    if (error) return { ok: false, message: describeDatabaseError(error) };
    if (!data?.length) return { ok: false, message: NOT_SAVED };
  }

  revalidateActivity(schoolSlug, record.activity.slug);
  return { ok: true, savedAt: new Date().toISOString() };
}

// ------------------------------------------------------------------------------------------------
// Status changes (submit, publish, review)
// ------------------------------------------------------------------------------------------------
const SUCCESS_MESSAGE: Record<StatusAction, string> = {
  submit: "Submitted for review. An administrator will publish it or send it back with notes.",
  publish: "Published. Students can see this activity now.",
  approve: "Approved.",
  return: "Returned to staff with your notes.",
  unpublish: "Unpublished. Students can no longer see this activity.",
  deactivate: "Marked inactive.",
  reactivate: "Reactivated as a draft.",
};

export async function changeStatusAction(
  schoolSlug: string,
  activityId: string,
  action: StatusAction,
  note?: string,
): Promise<ActionResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  // Arguments come from the browser: accept only known actions.
  if (!isStatusAction(action)) return { ok: false, message: "Unknown action." };
  const to = STATUS_ACTION_TARGET[action];
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) return { ok: false, message: "You don't have access to this activity." };

  const update: { status: ProfileStatus; review_note?: string | null } = { status: to };
  if (action === "return") {
    const trimmed = typeof note === "string" ? note.trim() : "";
    if (!trimmed) return { ok: false, message: "Add a note so staff know what to change." };
    update.review_note = trimmed.slice(0, 2000);
  } else if (ctx.role === "ADMIN" && (action === "publish" || action === "approve")) {
    update.review_note = null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("activity_profiles").update(update).eq("id", record.profile.id).select("id");
  if (error) return { ok: false, message: describeDatabaseError(error) };
  if (!data?.length) return { ok: false, message: NOT_SAVED };

  revalidateActivity(schoolSlug, record.activity.slug);
  return { ok: true, savedAt: new Date().toISOString(), message: SUCCESS_MESSAGE[action] };
}

export async function markVerifiedAction(schoolSlug: string, activityId: string): Promise<ActionResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) return { ok: false, message: "You don't have access to this activity." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activity_profiles")
    .update({ last_verified_at: new Date().toISOString() })
    .eq("id", record.profile.id)
    .select("id");
  if (error) return { ok: false, message: describeDatabaseError(error) };
  if (!data?.length) return { ok: false, message: NOT_SAVED };
  revalidateActivity(schoolSlug, record.activity.slug);
  return { ok: true, savedAt: new Date().toISOString(), message: "Thanks! Marked as up to date." };
}
