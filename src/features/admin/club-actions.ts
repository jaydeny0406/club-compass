"use server";
import { removePictureFiles } from "@/features/pictures/files";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";
import type { AdminResult } from "./people-actions";

/**
 * Deletes a club that was added by mistake. The files of its picture go first, because nobody has the right
 * to delete them once the club is gone. So the database is asked before that whether the club can go at all.
 */
export async function deleteClubAction(schoolSlug: string, activityId: string): Promise<AdminResult> {
  await requireArea(schoolSlug, "admin");
  if (!isId(activityId)) return { ok: false, message: "This club isn’t there anymore." };
  const supabase = await createSupabaseServerClient();
  const check = await supabase.rpc("check_delete_activity", { p_activity_id: activityId });
  if (check.error) return { ok: false, message: describeDatabaseError(check.error) };
  if (check.data) return { ok: false, message: check.data };
  if (!(await removePictureFiles(supabase, activityId))) return { ok: false, message: "Its picture couldn’t be deleted, so the club is still there. Please try again." };
  const { error } = await supabase.rpc("delete_activity", { p_activity_id: activityId });
  // Its own page is still on the screen, so the browser goes to another one instead of loading it again.
  return error ? { ok: false, message: describeDatabaseError(error) } : { ok: true, message: "The club is deleted." };
}
