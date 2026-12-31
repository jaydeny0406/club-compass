import { createClient } from "@supabase/supabase-js";
// @ts-expect-error - plain ESM module shared with the seed script
import { localSupabaseStatus } from "../../scripts/lib-supabase-status.mjs";
// @ts-expect-error - plain ESM module shared with the seed script
import { PASSWORD } from "../../scripts/local-test-accounts.mjs";
import { PICTURE_BUCKET } from "../../src/lib/pictures/address";
import type { Database } from "../../src/types/database";
import { ACCOUNTS } from "./helpers";

/** Full access to this computer's own test database. Nothing in src/ may have this. */
function fullAccess() {
  const status = localSupabaseStatus() as { API_URL: string; SECRET_KEY?: string; SERVICE_ROLE_KEY?: string };
  return createClient<Database>(status.API_URL, (status.SECRET_KEY ?? status.SERVICE_ROLE_KEY)!, { auth: { persistSession: false } });
}

/** The database as one of the test accounts, with the same rules as on the site. */
export async function signedIn(email: string) {
  const status = localSupabaseStatus() as { API_URL: string; PUBLISHABLE_KEY: string };
  const client = createClient<Database>(status.API_URL, status.PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD as string });
  if (error) throw error;
  return client;
}

/**
 * A school that only exists during a test, for tests of what changes a whole school. It has the usual
 * categories and formats, and its school year is over since May 29, 2026.
 */
export async function openTestSchool(stamp: string) {
  const database = fullAccess();
  const domain = `${stamp}.test`;
  const { data: school } = await database
    .from("schools")
    .insert({ slug: `school-${stamp}`, name: `Test School ${stamp}`, timezone: "America/Chicago", staff_email_domains: [domain], student_email_domains: [`stu.${domain}`] })
    .select("id, slug, name")
    .single()
    .throwOnError();
  await database
    .from("academic_years")
    .insert({ school_id: school.id, label: "2025-2026", start_date: "2025-08-13", end_date: "2026-05-29", is_current: true })
    .throwOnError();

  const accounts: string[] = [];
  /** An account that has signed in before, such as "Ada Admin". Returns its address. */
  async function addAccount(name: string, role: "STUDENT" | "STAFF" | "ADMIN") {
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@${role === "STUDENT" ? "stu." : ""}${domain}`;
    const { data, error } = await database.auth.admin.createUser({ email, password: PASSWORD as string, email_confirm: true, user_metadata: { full_name: name } });
    if (error) throw error;
    accounts.push(data.user.id);
    await database.from("school_memberships").insert({ school_id: school.id, user_id: data.user.id, role }).throwOnError();
    return email;
  }
  /** Deletes the school with everything in it, and its accounts. */
  async function remove() {
    // Its clubs first: a school year can't be deleted while a club has a page for it.
    await database.from("activities").delete().eq("school_id", school.id).throwOnError();
    await database.from("schools").delete().eq("id", school.id).throwOnError();
    for (const id of accounts) {
      const { error } = await database.auth.admin.deleteUser(id);
      if (error) throw error;
    }
  }
  return { ...school, domain, addAccount, remove };
}

/**
 * A published club that students can join any time, for tests that shouldn't touch the clubs already
 * there. An administrator makes it.
 */
export async function publishTestClub(name: string, teacherEmail: string, { slug, adminEmail } = { slug: "nnhs", adminEmail: ACCOUNTS.admin as string }): Promise<{ id: string; slug: string }> {
  const admin = await signedIn(adminEmail);
  const { data: school } = await admin.from("schools").select("id").eq("slug", slug).single().throwOnError();
  const [{ data: format }, { data: category }] = await Promise.all([
    admin.from("activity_types").select("id").eq("school_id", school.id).eq("code", "CLUB").single().throwOnError(),
    admin.from("categories").select("id").eq("school_id", school.id).eq("code", "STEM").single().throwOnError(),
  ]);
  const { data: id } = await admin
    .rpc("create_activity_draft", { p_school_id: school.id, p_name: name, p_activity_type_id: format.id, p_primary_category_id: category.id })
    .throwOnError();
  await admin.rpc("assign_activity_editor", { p_activity_id: id, p_email: teacherEmail }).throwOnError();
  const answers = {
    summary: "A club that only exists during a test.",
    team_format: "BOTH",
    schedule_notes: "Whenever the tests run.",
    join_type: "OPEN",
    join_any_time: "YES",
  } as const;
  await admin.from("activity_profiles").update({ ...answers, status: "PUBLISHED" }).eq("activity_id", id).select("id").single().throwOnError();
  const { data: club } = await admin.from("activities").select("id, slug").eq("id", id).single().throwOnError();
  await admin.auth.signOut({ scope: "local" });
  return club;
}

/** The names of a club's picture files, as an administrator sees them. */
export async function pictureFiles(clubId: string): Promise<string[]> {
  const admin = await signedIn(ACCOUNTS.admin);
  const { data, error } = await admin.storage.from(PICTURE_BUCKET).list(clubId);
  if (error) throw error;
  await admin.auth.signOut({ scope: "local" });
  return data.map((file) => file.name).sort();
}

/** Takes a club off a test student's private list, and returns how to put the list back as it was. */
export async function takeOffSavedList(studentEmail: string, clubSlug: string): Promise<() => Promise<void>> {
  const student = await signedIn(studentEmail);
  const { data: club } = await student.from("activities").select("id").eq("slug", clubSlug).single().throwOnError();
  const { data: saved } = await student.from("student_plan_activities").select("activity_id").eq("activity_id", club.id).throwOnError();
  const save = (on: boolean) => student.rpc("set_activity_saved", { p_activity_id: club.id, p_saved: on }).throwOnError();
  await save(false);
  return async () => {
    await save(saved.length > 0);
    await student.auth.signOut({ scope: "local" });
  };
}

/**
 * The calendar tests borrow the demo school Riverbend, so Naperville North's calendars stay as they
 * are. Its student gets one saved club, and school is from 8:20 AM to 3:05 PM. Call what this returns
 * to put everything back, and to delete what has the test's stamp in its name.
 */
export async function borrowRiverbend(stamp: string): Promise<() => Promise<void>> {
  const [student, admin] = await Promise.all([signedIn(ACCOUNTS.riverbendStudent), signedIn(ACCOUNTS.riverbendAdmin)]);
  const { data: club } = await student.from("activities").select("id, school_id").eq("slug", "robotics").single().throwOnError();
  const { data: account } = await student.auth.getUser();
  const calendar = { school_id: club.school_id, user_id: account.user!.id };
  const [{ data: hours }, { data: settings }, { data: saved }] = await Promise.all([
    admin.from("school_hours").select("school_id, weekday, start_time, end_time").throwOnError(),
    student.from("calendar_settings").select("show_school, hidden_activity_ids").maybeSingle().throwOnError(),
    student.from("student_plan_activities").select("activity_id").eq("activity_id", club.id).throwOnError(),
  ]);

  const everything = { show_school: true, hidden_activity_ids: [] };
  await student.from("calendar_settings").upsert({ ...calendar, ...everything }).throwOnError();
  await student.rpc("set_activity_saved", { p_activity_id: club.id, p_saved: true }).throwOnError();
  await admin
    .from("school_hours")
    .upsert([1, 2, 3, 4, 5].map((weekday) => ({ school_id: club.school_id, weekday, start_time: "08:20", end_time: "15:05" })))
    .throwOnError();

  return async () => {
    await Promise.all([student, admin].map((client) => client.from("personal_events").delete().like("title", `%${stamp}%`).throwOnError()));
    await student.from("calendar_settings").upsert({ ...calendar, ...(settings ?? everything) }).throwOnError();
    await student.rpc("set_activity_saved", { p_activity_id: club.id, p_saved: saved.length > 0 }).throwOnError();
    await admin.from("school_days_off").delete().like("name", `%${stamp}%`).throwOnError();
    await admin.from("school_hours").delete().eq("school_id", club.school_id).throwOnError();
    if (hours.length > 0) await admin.from("school_hours").insert(hours).throwOnError();
    await Promise.all([student, admin].map((client) => client.auth.signOut({ scope: "local" })));
  };
}

/**
 * Deletes what a test made on the local site, so test clubs don't pile up there. Only touches
 * activities and imports with the test's own stamp in the name, and the imports it names.
 */
export async function removeTestData(stamp: string, importIds: string[] = []) {
  if (!/^[a-z0-9]{8,}$/.test(stamp)) throw new Error("A stamp has to be unique to one test run.");
  const database = fullAccess();
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(`Couldn't clean up after the test: ${error.message}`);
  };

  if (importIds.length > 0) {
    // The hidden drafts of an import that a failed test left open.
    const { data, error } = await database.from("directory_import_items").select("activity_id").in("import_id", importIds).eq("mode", "NEW").in("status", ["READY", "SKIPPED"]);
    check({ error });
    const drafts = (data ?? []).map((d) => d.activity_id).filter((id) => id !== null);
    if (drafts.length > 0) check(await database.from("activities").delete().in("id", drafts));
    check(await database.from("directory_imports").delete().in("id", importIds));
  }
  const { data: clubs, error } = await database.from("activities").select("id").like("name", `%${stamp}%`);
  check({ error });
  for (const club of clubs ?? []) {
    // Deleting a club doesn't delete the files of its picture.
    const { data: files } = await database.storage.from(PICTURE_BUCKET).list(club.id);
    if (files?.length) check(await database.storage.from(PICTURE_BUCKET).remove(files.map((file) => `${club.id}/${file.name}`)));
  }
  check(await database.from("activities").delete().like("name", `%${stamp}%`));
  check(await database.from("directory_imports").delete().like("file_name", `%${stamp}%`));
  // The administrators' history keeps the names of deleted clubs.
  check(await database.from("activity_log").delete().like("activity_name", `%${stamp}%`));
}
