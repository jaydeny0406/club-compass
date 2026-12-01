"use server";
import { revalidatePath } from "next/cache";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { describeDatabaseError } from "@/lib/activities/errors";

export type SaveResult = { ok: true; saved: boolean } | { ok: false; message: string };

/** Saves or unsaves an activity in the signed-in user's private "Saved Activities" list. */
export async function setSavedAction(schoolSlug: string, activityId: string, saved: boolean): Promise<SaveResult> {
  await requireArea(schoolSlug, "student");
  if (typeof activityId !== "string" || !/^[0-9a-f-]{36}$/i.test(activityId) || typeof saved !== "boolean") {
    return { ok: false, message: "That activity is not available." };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_activity_saved", { p_activity_id: activityId, p_saved: saved });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}/saved`);
  return { ok: true, saved };
}
