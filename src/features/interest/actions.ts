"use server";
import { revalidatePath } from "next/cache";
import { formDataToObject } from "@/components/forms/fields";
import { canEditActivity, loadActivityRecord } from "@/features/activities/queries";
import { describeDatabaseError } from "@/lib/activities/errors";
import { joinStatusFor } from "@/lib/activities/join-input";
import { requireArea } from "@/lib/auth/session";
import { todayInZone } from "@/lib/dates/zoned";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { interestSchema } from "@/lib/validation/interest";
import { issuesToErrors } from "@/lib/validation/schedule";
import { loadMyInterests } from "./queries";

type Refused = { ok: false; message?: string; errors?: Record<string, string> };
export type InterestResult = { ok: true } | Refused;

const isId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
const NOT_AVAILABLE: Refused = { ok: false, message: "That activity is not available." };

function refreshPages(schoolSlug: string) {
  revalidatePath("/s/[schoolSlug]/activities/[activitySlug]", "page");
  revalidatePath(`/s/${schoolSlug}/saved`);
}

/** "I'm interested": sends the student's details to one club, or corrects them. */
export async function sendInterestAction(schoolSlug: string, activityId: string, formData: FormData): Promise<InterestResult> {
  const ctx = await requireArea(schoolSlug, "student");
  if (ctx.role !== "STUDENT") return { ok: false, message: "Only students can send this form." };
  if (!isId(activityId) || !(formData instanceof FormData)) return NOT_AVAILABLE;
  const parsed = interestSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };

  const record = await loadActivityRecord(ctx.school.id, activityId);
  if (!record || record.profile.status !== "PUBLISHED") return NOT_AVAILABLE;
  const { timezone } = ctx.school;
  if (joinStatusFor(record, timezone, todayInZone(timezone)).state === "CLOSED") {
    // Someone who signed up in time can still correct their details.
    const mine = await loadMyInterests(ctx.school.id, ctx.user.id);
    if (!mine.some((i) => i.activityId === activityId)) return { ok: false, message: "This club is closed for the season." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("send_interest", {
    p_activity_id: activityId,
    p_name: parsed.data.name,
    p_grade: parsed.data.grade,
    p_is_new: parsed.data.is_new,
    p_student_number: parsed.data.student_number,
  });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  refreshPages(schoolSlug);
  return { ok: true };
}

/** "No longer interested": the teacher keeps the name, email and date, and nothing else. */
export async function withdrawInterestAction(schoolSlug: string, activityId: string): Promise<InterestResult> {
  await requireArea(schoolSlug, "student");
  if (!isId(activityId)) return NOT_AVAILABLE;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("withdraw_interest", { p_activity_id: activityId });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  refreshPages(schoolSlug);
  return { ok: true };
}

/**
 * The teacher added these students to the club's own email list. `newest` is the last sign-up on the
 * teacher's screen, so someone who signed up a moment ago isn't marked without having been seen.
 */
export async function markAddedAction(schoolSlug: string, activityId: string, newest: string): Promise<InterestResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (!isId(activityId) || typeof newest !== "string" || Number.isNaN(Date.parse(newest))) return NOT_AVAILABLE;
  if (!(await canEditActivity(ctx.school.id, ctx.role, ctx.user.id, activityId))) return NOT_AVAILABLE;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("activity_interests")
    .update({ added_at: new Date().toISOString() })
    .eq("school_id", ctx.school.id)
    .eq("activity_id", activityId)
    .lte("interested_at", newest)
    .is("added_at", null)
    .is("withdrawn_at", null);
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}/staff/activities`, "layout");
  return { ok: true };
}
