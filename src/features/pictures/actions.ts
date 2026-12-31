"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { canEditActivity } from "@/features/activities/queries";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea } from "@/lib/auth/session";
import { PICTURE_BUCKET, pictureFile } from "@/lib/pictures/address";
import { isPictureSize, PICTURE_SIZES, type PictureSize } from "@/lib/pictures/crop";
import { readJpeg } from "@/lib/pictures/jpeg";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";
import { removePictureFiles } from "./files";

type Refused = { ok: false; message: string };
export type PictureResult = { ok: true } | Refused;
/** `oldIsLeft`: the new picture is saved, but the files of the one before couldn't be deleted. */
export type SavedPictureResult = { ok: true; oldIsLeft: boolean } | Refused;

const NO_ACCESS: Refused = { ok: false, message: "You don't have permission to change this activity." };
const NOT_SAVED: Refused = { ok: false, message: "The picture couldn't be saved. Please try again." };

async function readPicture(answers: FormData, size: PictureSize): Promise<Uint8Array | null> {
  const file = answers.get(size);
  if (!(file instanceof Blob) || file.size > PICTURE_SIZES[size].maxBytes) return null;
  const jpeg = readJpeg(new Uint8Array(await file.arrayBuffer()));
  return jpeg && isPictureSize(size, jpeg.width, jpeg.height) ? jpeg.bytes : null;
}

/** Adds the club's picture, or puts it in place of the one it has. */
export async function savePictureAction(schoolSlug: string, activityId: string, answers: FormData): Promise<SavedPictureResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (!isId(activityId) || !(answers instanceof FormData)) return NO_ACCESS;
  if (!(await canEditActivity(ctx.school.id, ctx.role, ctx.user.id, activityId))) return NO_ACCESS;
  if (answers.get("allowed") !== "yes") return { ok: false, message: "Everyone in the picture has to be allowed to be shown." };
  const [large, small] = await Promise.all([readPicture(answers, "large"), readPicture(answers, "small")]);
  if (!large || !small) return { ok: false, message: "That isn't a picture this site can use. Try a JPG or PNG file." };

  const supabase = await createSupabaseServerClient();
  const files = supabase.storage.from(PICTURE_BUCKET);
  const picture = { activityId, key: randomUUID() };
  const uploads = await Promise.all([
    files.upload(pictureFile(picture, "large"), large, { contentType: "image/jpeg" }),
    files.upload(pictureFile(picture, "small"), small, { contentType: "image/jpeg" }),
  ]);
  const { data: old, error: unknown } = await supabase.from("activity_pictures").select("file_key").eq("activity_id", activityId).maybeSingle();
  const ready = !unknown && uploads.every((u) => !u.error);
  const { error } = ready
    ? await supabase.from("activity_pictures").upsert({ activity_id: activityId, school_id: ctx.school.id, file_key: picture.key })
    : { error: null };
  if (!ready || error) {
    await removePictureFiles(supabase, activityId, [picture.key]);
    return error ? { ok: false, message: describeDatabaseError(error) } : NOT_SAVED;
  }
  const oldIsGone = !old || (await removePictureFiles(supabase, activityId, [old.file_key]));
  revalidatePath(`/s/${schoolSlug}`, "layout");
  return { ok: true, oldIsLeft: !oldIsGone };
}

/** Takes the picture off the site, and deletes its files for good. */
export async function removePictureAction(schoolSlug: string, activityId: string): Promise<PictureResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (!isId(activityId) || !(await canEditActivity(ctx.school.id, ctx.role, ctx.user.id, activityId))) return NO_ACCESS;
  const supabase = await createSupabaseServerClient();
  // The files first: if that doesn't work, the picture is still there to try again.
  if (!(await removePictureFiles(supabase, activityId))) return { ok: false, message: "The picture couldn't be removed. Please try again." };
  const { error } = await supabase.from("activity_pictures").delete().eq("activity_id", activityId);
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}`, "layout");
  return { ok: true };
}
