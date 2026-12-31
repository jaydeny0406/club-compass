"use server";
// What an administrator can do with the clubs an import found: correct them, choose where they go
// and who gets to edit them, and publish them. Only administrators get past requireArea(), and the
// database checks it again.
import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { loadActivityRecords, loadTaxonomy } from "@/features/activities/queries";
import { describeDatabaseError } from "@/lib/activities/errors";
import { parsePeople, type Person } from "@/lib/activities/people";
import type { ActivityRecord } from "@/lib/activities/records";
import { requireArea, type SchoolContext } from "@/lib/auth/session";
import { canPublish, groupOf, type ItemMode } from "@/lib/import/club-view";
import { joinExisting, leaveExisting } from "@/lib/import/place-club";
import { addTeacher, changeTeacher, withSponsorEmail, type TeacherList, type TeacherResult } from "@/lib/import/teachers";
import type { ImportAnswers, ImportNotice, ImportTeacher } from "@/lib/import/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";
import { loadDomains, loadImport, loadSiteActivities, toJson } from "./queries";

export type CheckResult = { ok: true; message?: string } | { ok: false; message: string };

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type School = SchoolContext["school"];

const CHANGED = "This club was changed in another tab. Refresh the page and try again.";
/** Small enough for the database to finish well within its time limit. */
const PUBLISH_AT_ONCE = 25;
const MAX_SPONSORS = 10;

const clubs = (n: number) => (n === 1 ? "1 club" : `${n} clubs`);

// ------------------------------------------------------------------------------------------------
// One club
// ------------------------------------------------------------------------------------------------
type OpenClub = {
  supabase: Supabase;
  school: School;
  id: string;
  mode: ItemMode;
  activityId: string | null;
  answers: ImportAnswers;
} & TeacherList;

/** A club that has been read and isn't published, skipped or handed over yet. */
async function openClub(schoolSlug: string, itemId: string): Promise<OpenClub | null> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isId(itemId)) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("directory_import_items")
    .select("id, status, mode, activity_id, answers, teachers, notices")
    .eq("school_id", school.id)
    .eq("id", itemId)
    .maybeSingle();
  if (error || !data || data.status !== "READY" || !data.answers) return null;
  return {
    supabase,
    school,
    id: data.id,
    mode: data.mode,
    activityId: data.activity_id,
    answers: data.answers as unknown as ImportAnswers,
    teachers: data.teachers as ImportTeacher[],
    notices: data.notices as ImportNotice[],
  };
}

/** Saves a changed club. Whatever stopped it from being published before may be fixed now. */
async function saveClub(club: OpenClub, change: Partial<TeacherList & { answers: ImportAnswers }>): Promise<CheckResult> {
  const { error } = await club.supabase
    .from("directory_import_items")
    .update({
      ...(change.teachers ? { teachers: toJson(change.teachers) } : {}),
      ...(change.notices ? { notices: toJson(change.notices) } : {}),
      ...(change.answers ? { answers: toJson(change.answers) } : {}),
      problem: null,
    })
    .eq("id", club.id);
  if (error) return { ok: false, message: describeDatabaseError(error) };
  refresh();
  return { ok: true };
}

/** "Looks right": the admin looked at these and is fine with them. */
export async function settleNoticesAction(schoolSlug: string, itemId: string, noticeIds: string[], done: boolean): Promise<CheckResult> {
  const club = await openClub(schoolSlug, itemId);
  if (!club || !Array.isArray(noticeIds)) return { ok: false, message: CHANGED };
  return saveClub(club, { notices: club.notices.map((n) => (noticeIds.includes(n.id) ? { ...n, done: done === true } : n)) });
}

const changeSchema = z.strictObject({
  name: z.string().trim().min(2, "Enter the club's name.").max(120, "Keep the name under 120 characters.").optional(),
  activity_type_id: z.uuid().optional(),
  primary_category_id: z.uuid().optional(),
  team_format: z.enum(["INDIVIDUAL", "TEAM", "BOTH"]).optional(),
});
export type ClubChange = z.infer<typeof changeSchema>;

/** The choices the document doesn't make, and the name. Only for new pages. */
export async function changeClubAction(schoolSlug: string, itemId: string, input: ClubChange): Promise<CheckResult> {
  const club = await openClub(schoolSlug, itemId);
  if (!club || club.mode !== "NEW" || !club.activityId) return { ok: false, message: CHANGED };
  const parsed = changeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "That choice isn't available." };
  const { name, activity_type_id, primary_category_id, team_format } = parsed.data;
  const { supabase, school, activityId } = club;

  const taxonomy = await loadTaxonomy(school.id);
  if (activity_type_id && !taxonomy.activityTypes.some((t) => t.id === activity_type_id)) return { ok: false, message: "Choose a format from the list." };
  if (primary_category_id && !taxonomy.categories.some((c) => c.id === primary_category_id)) return { ok: false, message: "Choose a category from the list." };
  const record = (await loadActivityRecords(school.id, [activityId])).get(activityId);
  if (!record) return { ok: false, message: CHANGED };

  if (name || activity_type_id) {
    const { error } = await supabase
      .from("activities")
      .update({ ...(name ? { name } : {}), ...(activity_type_id ? { activity_type_id } : {}) })
      .eq("id", activityId);
    if (error) return { ok: false, message: describeDatabaseError(error) };
  }
  let additional = club.answers.additional_category_ids;
  if (primary_category_id) {
    additional = record.categories.filter((c) => !c.isPrimary && c.id !== primary_category_id).map((c) => c.id);
    const { error } = await supabase.rpc("set_activity_categories", {
      p_activity_id: activityId,
      p_primary_category_id: primary_category_id,
      p_additional_category_ids: additional,
    });
    if (error) return { ok: false, message: describeDatabaseError(error) };
  }
  if (team_format) {
    const { error } = await supabase.from("activity_profiles").update({ team_format }).eq("id", record.profile.id);
    if (error) return { ok: false, message: describeDatabaseError(error) };
  }

  // Kept with the answers too, in case the admin moves the club to another page and back.
  return saveClub(club, {
    answers: {
      ...club.answers,
      name: name ?? club.answers.name,
      activity_type_id: activity_type_id ?? club.answers.activity_type_id,
      primary_category_id: primary_category_id ?? club.answers.primary_category_id,
      additional_category_ids: additional,
      profile: { ...club.answers.profile, ...(team_format ? { team_format } : {}) },
    },
  });
}

// ------------------------------------------------------------------------------------------------
// Teachers
// ------------------------------------------------------------------------------------------------
/** Ticks or unticks a teacher, or corrects their email. */
export async function changeTeacherAction(schoolSlug: string, itemId: string, index: number, change: { include?: boolean; email?: string }): Promise<CheckResult> {
  const email = typeof change?.email === "string" ? change.email : undefined;
  const include = typeof change?.include === "boolean" ? change.include : undefined;
  return updateTeachers(schoolSlug, itemId, (list, school, hasEditors) => changeTeacher(list, index, { email, include }, school, hasEditors), (teachers) =>
    email === undefined ? null : (teachers[index] ?? null),
  );
}

/** Adds a teacher the document didn't have. With a name, they are also listed on the page. */
export async function addTeacherAction(schoolSlug: string, itemId: string, given: { name: string; email: string }): Promise<CheckResult> {
  const name = typeof given?.name === "string" ? given.name : "";
  const email = typeof given?.email === "string" ? given.email : "";
  return updateTeachers(schoolSlug, itemId, (list, school, hasEditors) => addTeacher(list, { name, email }, school, hasEditors), (teachers) => teachers.at(-1) ?? null);
}

async function updateTeachers(
  schoolSlug: string,
  itemId: string,
  change: (list: TeacherList, school: { staffDomains: string[] }, hasEditors: boolean) => TeacherResult,
  /** The teacher whose email the page should show too, if any. */
  newEmailOf: (teachers: ImportTeacher[]) => ImportTeacher | null,
): Promise<CheckResult> {
  const club = await openClub(schoolSlug, itemId);
  if (!club) return { ok: false, message: CHANGED };
  const [domains, hasEditors] = await Promise.all([loadDomains(club.school.id), pageHasEditors(club)]);
  const result = change(club, { staffDomains: domains.staff }, hasEditors);
  if (!result.ok) return result;

  const teacher = newEmailOf(result.teachers);
  let answers: ImportAnswers | undefined;
  if (teacher?.email && teacher.name) {
    const listed = listTeacher(parsePeople(club.answers.profile.sponsors), teacher);
    if (listed) answers = { ...club.answers, profile: { ...club.answers.profile, sponsors: listed as unknown as ImportAnswers["profile"][string] } };
    const error = await listOnDraft(club, teacher);
    if (error) return { ok: false, message: error };
  }
  return saveClub(club, { teachers: result.teachers, notices: result.notices, answers });
}

/** The page's list of teachers with this one's email, or with them added. Null: nothing to change. */
function listTeacher(sponsors: Person[], teacher: ImportTeacher): Person[] | null {
  if (!teacher.email) return null;
  const corrected = withSponsorEmail(sponsors, teacher.name, teacher.email);
  if (corrected) return corrected;
  return sponsors.length < MAX_SPONSORS ? [...sponsors, { name: teacher.name, title: teacher.title, email: teacher.email }] : null;
}

/** A page that is already on the site only changes when the import is published. */
async function listOnDraft({ supabase, school, mode, activityId }: OpenClub, teacher: ImportTeacher): Promise<string | null> {
  if (mode !== "NEW" || !activityId) return null;
  const record: ActivityRecord | undefined = (await loadActivityRecords(school.id, [activityId])).get(activityId);
  const sponsors = record && listTeacher(parsePeople(record.profile.sponsors), teacher);
  if (!sponsors) return null;
  const { error } = await supabase.from("activity_profiles").update({ sponsors: toJson(sponsors) }).eq("id", record.profile.id);
  return error ? describeDatabaseError(error) : null;
}

async function pageHasEditors({ school, mode, activityId }: OpenClub): Promise<boolean> {
  if (mode === "NEW" || !activityId) return false;
  const page = (await loadSiteActivities(school.id)).find((a) => a.id === activityId);
  return (page?.editorEmails.length ?? 0) > 0;
}

// ------------------------------------------------------------------------------------------------
// Which page a club belongs to
// ------------------------------------------------------------------------------------------------
/** null: a new page. Otherwise a page on the site: only fill in blanks, or use the document's answers. */
export async function choosePageAction(schoolSlug: string, itemId: string, choice: { activityId: string | null; replace?: boolean }): Promise<CheckResult> {
  const club = await openClub(schoolSlug, itemId);
  if (!club || !(choice?.activityId === null || isId(choice?.activityId))) return { ok: false, message: CHANGED };
  const { supabase, school } = club;
  const activityId = choice.activityId;
  const page = activityId ? (await loadSiteActivities(school.id)).find((a) => a.id === activityId) : null;
  if (activityId && !page) return { ok: false, message: "That page isn't on the site any more. Refresh the page and try again." };

  const { error } = await supabase.rpc("set_import_item_target", {
    p_item_id: club.id,
    ...(activityId ? { p_activity_id: activityId, p_replace: choice.replace === true } : {}),
  });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  // Only switching between "fill in blanks" and "replace": the teachers stay as the admin left them.
  if (page && club.mode !== "NEW" && club.activityId === activityId) return saveClub(club, {});
  const { staff } = await loadDomains(school.id);
  const fresh = leaveExisting(club, { staffDomains: staff });
  return saveClub(club, page ? joinExisting(fresh, page) : fresh);
}

// ------------------------------------------------------------------------------------------------
// Several clubs at once
// ------------------------------------------------------------------------------------------------
const validIds = (importId: unknown, itemIds: unknown): itemIds is string[] => isId(importId) && Array.isArray(itemIds) && itemIds.length > 0 && itemIds.every(isId);

function revalidateSite(schoolSlug: string) {
  revalidatePath(`/s/${schoolSlug}/staff`, "layout");
  revalidatePath(`/s/${schoolSlug}/admin`, "layout");
  revalidatePath(`/s/${schoolSlug}/explore`);
}

/**
 * Publishes the clubs that are ready. One with something left to check is never published, and a
 * page the document has nothing new for is left alone, so its teachers aren't asked to check it.
 */
export async function publishClubsAction(schoolSlug: string, importId: string, itemIds: string[]): Promise<CheckResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!validIds(importId, itemIds)) return { ok: false, message: CHANGED };
  const detail = await loadImport(school.id, importId);
  const chosen = detail?.clubs.filter((c) => itemIds.includes(c.id)) ?? [];
  const ready = chosen.filter(canPublish).map((c) => c.id);
  const same = chosen.filter((c) => groupOf(c) === "same").map((c) => c.id);
  if (ready.length + same.length === 0) return { ok: false, message: "There is still something to check first. Refresh the page and try again." };

  const { done, failed, message }: Finished = ready.length > 0 ? await finishClubs(importId, ready, true) : { done: 0, failed: 0 };
  let problem = message;
  if (same.length > 0 && !problem) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("skip_import_items", { p_import_id: importId, p_item_ids: same, p_skip: true });
    if (error) problem = describeDatabaseError(error);
  }
  revalidateSite(schoolSlug);
  if (problem) return { ok: false, message: problem };
  if (failed > 0) return { ok: false, message: `${done > 0 ? `${clubs(done)} published. ` : ""}${clubs(failed)} couldn't be published. The reason is shown with each one.` };
  return { ok: true, message: done > 0 ? `${clubs(done)} published. Students can see ${done === 1 ? "it" : "them"} now.` : "Done. There was nothing new to publish." };
}

/** Gives unfinished clubs to their teachers, who find them as drafts under My Activities. */
export async function handOverClubsAction(schoolSlug: string, importId: string, itemIds: string[]): Promise<CheckResult> {
  await requireArea(schoolSlug, "admin");
  if (!validIds(importId, itemIds)) return { ok: false, message: CHANGED };
  const { done, failed, message } = await finishClubs(importId, itemIds, false);
  revalidateSite(schoolSlug);
  if (message) return { ok: false, message };
  if (failed > 0) return { ok: false, message: `${done > 0 ? `${clubs(done)} given to their teachers. ` : ""}${clubs(failed)} couldn't be handed over. The reason is shown with each one.` };
  return { ok: true, message: `${done === 1 ? "The club was" : `${clubs(done)} were`} given to ${done === 1 ? "its teacher" : "their teachers"} to finish.` };
}

type Finished = { done: number; failed: number; message?: string };

async function finishClubs(importId: string, itemIds: string[], publish: boolean): Promise<Finished> {
  const supabase = await createSupabaseServerClient();
  let done = 0;
  let failed = 0;
  for (let i = 0; i < itemIds.length; i += PUBLISH_AT_ONCE) {
    const { data, error } = await supabase.rpc("finish_import_items", { p_import_id: importId, p_item_ids: itemIds.slice(i, i + PUBLISH_AT_ONCE), p_publish: publish });
    if (error) return { done, failed, message: describeDatabaseError(error) };
    for (const row of data) {
      if (row.ok) {
        done += 1;
        continue;
      }
      failed += 1;
      const problem = describeDatabaseError({ code: row.error_code, message: row.error_message });
      await supabase.from("directory_import_items").update({ problem: problem.slice(0, 500) }).eq("id", row.item_id);
    }
  }
  return done + failed > 0 ? { done, failed } : { done, failed, message: CHANGED };
}

/** Leaves clubs out, or brings them back. */
export async function skipClubsAction(schoolSlug: string, importId: string, itemIds: string[], skip: boolean): Promise<CheckResult> {
  await requireArea(schoolSlug, "admin");
  if (!validIds(importId, itemIds)) return { ok: false, message: CHANGED };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("skip_import_items", { p_import_id: importId, p_item_ids: itemIds, p_skip: skip === true });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  if (!skip) {
    // One that was never read goes back in line.
    const { count } = await supabase.from("directory_import_items").select("id", { count: "exact", head: true }).eq("import_id", importId).eq("status", "WAITING");
    if (count) await supabase.from("directory_imports").update({ status: "READING" }).eq("id", importId).eq("status", "CHECKING");
  }
  refresh();
  return { ok: true };
}

/** Removes an import with its unpublished drafts. Clubs that were already added stay. */
export async function removeImportAction(schoolSlug: string, importId: string): Promise<CheckResult> {
  await requireArea(schoolSlug, "admin");
  if (!isId(importId)) return { ok: false, message: CHANGED };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("remove_directory_import", { p_import_id: importId });
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidateSite(schoolSlug);
  return { ok: true, message: data > 0 ? `Import removed, with ${data} unpublished ${data === 1 ? "draft" : "drafts"}.` : "Import removed." };
}
