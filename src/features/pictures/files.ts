import "server-only";
import { PICTURE_BUCKET } from "@/lib/pictures/address";
import type { ServerSupabase } from "@/lib/supabase/server";

/**
 * Deletes the files of these pictures of a club, or of all its pictures. Says whether they are gone.
 * What an upload left behind when it broke off goes too, whenever a picture of the club is removed.
 */
export async function removePictureFiles(supabase: ServerSupabase, activityId: string, keys?: string[]): Promise<boolean> {
  const bucket = supabase.storage.from(PICTURE_BUCKET);
  const { data, error } = await bucket.list(activityId);
  if (error) return false;
  const names = data.map((file) => file.name).filter((name) => !keys || keys.some((key) => name.startsWith(key)));
  if (names.length === 0) return true;
  const removed = await bucket.remove(names.map((name) => `${activityId}/${name}`));
  return !removed.error && removed.data.length === names.length;
}
