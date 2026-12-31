"use server";
// Who has access, and inviting teachers. Only administrators get past requireArea(), and the database
// checks every change again.
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";

export type AdminResult = { ok: true; message: string } | { ok: false; message: string };
export type InvitationResult = { ok: true; path: string; expiresAt: string } | { ok: false; message: string };

const GONE = { ok: false as const, message: "That person isn’t in this list anymore. Refresh the page." };

function finish(schoolSlug: string, error: { message: string } | null, message: string): AdminResult {
  if (error) return { ok: false, message: describeDatabaseError(error) };
  // Names of teachers are on the staff pages too.
  revalidatePath(`/s/${schoolSlug}`, "layout");
  return { ok: true, message };
}

async function changeMembership(schoolSlug: string, userId: string, change: { role: "STAFF" | "ADMIN" } | { is_active: boolean }, message: string): Promise<AdminResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isId(userId)) return GONE;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("school_memberships").update(change).eq("school_id", school.id).eq("user_id", userId).select("user_id");
  if (data?.length === 0) return GONE;
  return finish(schoolSlug, error, message);
}

/** Turns staff into an administrator, or an administrator back into staff. The database refuses it for students. */
export async function changeRoleAction(schoolSlug: string, userId: string, makeAdmin: boolean): Promise<AdminResult> {
  return changeMembership(schoolSlug, userId, { role: makeAdmin === true ? "ADMIN" : "STAFF" }, makeAdmin === true ? "They are an administrator now." : "They aren’t an administrator anymore.");
}

export async function setAccessAction(schoolSlug: string, userId: string, on: boolean): Promise<AdminResult> {
  return changeMembership(schoolSlug, userId, { is_active: on === true }, on === true ? "Their access is back on." : "Their access is turned off.");
}

/**
 * A private link for a teacher who hasn't signed in yet. The database only keeps its fingerprint, so
 * nobody can look the link up later.
 */
export async function createInvitationAction(schoolSlug: string, email: string): Promise<InvitationResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (typeof email !== "string") return GONE;
  const token = randomBytes(32).toString("base64url");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_staff_invitation", {
    p_school_id: school.id,
    p_email: email,
    p_token_hash: createHash("sha256").update(token).digest("hex"),
  });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  return { ok: true, path: `/s/${school.slug}/invite/${token}`, expiresAt: data };
}

/** Remembers when an administrator last wrote to these teachers. */
export async function markInvitedAction(schoolSlug: string, emails: string[]): Promise<void> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!Array.isArray(emails) || !emails.every((email) => typeof email === "string")) return;
  const supabase = await createSupabaseServerClient();
  // They travel in a web address, which has a limited length.
  for (let i = 0; i < emails.length; i += 50) {
    await supabase.from("activity_staff_invites").update({ invited_at: new Date().toISOString() }).eq("school_id", school.id).in("email", emails.slice(i, i + 50));
  }
  revalidatePath(`/s/${schoolSlug}`, "layout");
}

/** Fixes a typo in the address of a teacher who is waiting, for all their clubs at once. */
export async function fixEmailAction(schoolSlug: string, oldEmail: string, answers: FormData): Promise<AdminResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  const email = answers instanceof FormData ? answers.get("email") : null;
  if (typeof oldEmail !== "string" || typeof email !== "string" || !email.trim()) return { ok: false, message: "Enter the teacher’s school email." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("fix_teacher_email", { p_school_id: school.id, p_old_email: oldEmail, p_new_email: email });
  const who = email.trim().toLowerCase();
  return finish(schoolSlug, error, data === "ASSIGNED" ? `${who} has an account already, and can edit their clubs now.` : `The address is ${who} now. You can invite them.`);
}

/** Takes a teacher who never signed in off all their clubs. */
export async function removeWaitingAction(schoolSlug: string, email: string): Promise<AdminResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (typeof email !== "string") return GONE;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("activity_staff_invites").delete().eq("school_id", school.id).eq("email", email).select("email");
  if (data?.length === 0) return GONE;
  return finish(schoolSlug, error, `${email} is removed.`);
}
