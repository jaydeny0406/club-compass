"use server";
import { wasEverPublished } from "@/features/activities/queries";
import { findOpenImport } from "@/features/import/queries";
import { removePictureFiles } from "@/features/pictures/files";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";
import type { AdminResult } from "./people-actions";

/**
 * Deletes a club that was added by mistake. The database only allows it when students have never seen
 * the club. That is checked here too, before the files of its picture are gone.
 */
export async function deleteClubAction(schoolSlug: string, activityId: string): Promise<AdminResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isId(activityId)) return { ok: false, message: "This club isn’t there anymore." };
  const [published, openImport] = await Promise.all([wasEverPublished(school.id, activityId), findOpenImport(school.id, activityId)]);
  if (published) return { ok: false, message: "Students have seen this club, so it can’t be deleted. You can mark it inactive instead." };
  if (openImport) return { ok: false, message: "This club comes from an import that isn’t finished. Skip it there instead." };
  const supabase = await createSupabaseServerClient();
  if (!(await removePictureFiles(supabase, activityId))) return { ok: false, message: "Its picture couldn’t be deleted, so the club is still there. Please try again." };
  const { error } = await supabase.rpc("delete_activity", { p_activity_id: activityId });
  // Its own page is still on the screen, so the browser goes to another one instead of loading it again.
  return error ? { ok: false, message: describeDatabaseError(error) } : { ok: true, message: "The club is deleted." };
}
