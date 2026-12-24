"use server";
// Who can edit an activity. Only administrators choose this, and the database checks it again.
import { revalidatePath } from "next/cache";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "./actions";

const saved = (schoolSlug: string, message: string): ActionResult => {
  revalidatePath(`/s/${schoolSlug}/staff`, "layout");
  revalidatePath(`/s/${schoolSlug}/admin`, "layout");
  return { ok: true, savedAt: new Date().toISOString(), message };
};

export async function addEditorAction(schoolSlug: string, activityId: string, email: string): Promise<ActionResult> {
  await requireArea(schoolSlug, "admin");
  if (typeof email !== "string" || !email.trim()) return { ok: false, message: "Enter the teacher's school email." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("assign_activity_editor", { p_activity_id: activityId, p_email: email });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  const who = email.trim().toLowerCase();
  return saved(schoolSlug, data === "ASSIGNED" ? `${who} can edit this page now.` : `${who} can edit this page as soon as they sign in for the first time.`);
}

/** Takes away editing access. Works for a teacher with an account (userId) or one who hasn't signed in yet (email). */
export async function removeEditorAction(schoolSlug: string, activityId: string, who: { userId: string } | { email: string }): Promise<ActionResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  const supabase = await createSupabaseServerClient();
  const { data, error } =
    "userId" in who
      ? await supabase.from("activity_staff").delete().eq("school_id", school.id).eq("activity_id", activityId).eq("user_id", who.userId).select("activity_id")
      : await supabase.from("activity_staff_invites").delete().eq("school_id", school.id).eq("activity_id", activityId).eq("email", who.email).select("activity_id");
  if (error) return { ok: false, message: describeDatabaseError(error) };
  if (!data.length) return { ok: false, message: "That person was already removed. Refresh the page." };
  return saved(schoolSlug, "Removed. They can't edit this page anymore.");
}
