import { createClient } from "@supabase/supabase-js";
// @ts-expect-error - plain ESM module shared with the seed script
import { localSupabaseStatus } from "../../scripts/lib-supabase-status.mjs";
// @ts-expect-error - plain ESM module shared with the seed script
import { PASSWORD } from "../../scripts/local-test-accounts.mjs";
import type { Database } from "../../src/types/database";
import { ACCOUNTS } from "./helpers";

/**
 * A published club that students can join any time, for tests that shouldn't touch the clubs already
 * there. An administrator makes it, with the same rules as on the site.
 */
export async function publishTestClub(name: string, teacherEmail: string): Promise<{ id: string; slug: string }> {
  const status = localSupabaseStatus() as { API_URL: string; PUBLISHABLE_KEY: string };
  const admin = createClient<Database>(status.API_URL, status.PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error } = await admin.auth.signInWithPassword({ email: ACCOUNTS.admin, password: PASSWORD as string });
  if (error) throw error;
  const { data: school } = await admin.from("schools").select("id").eq("slug", "nnhs").single().throwOnError();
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

/**
 * Deletes what a test made on the local site, so test clubs don't pile up there. Only touches
 * activities and imports with the test's own stamp in the name, and the imports it names.
 */
export async function removeTestData(stamp: string, importIds: string[] = []) {
  if (!/^[a-z0-9]{8,}$/.test(stamp)) throw new Error("A stamp has to be unique to one test run.");
  // Full access to this computer's own test database. Nothing in src/ may have this.
  const status = localSupabaseStatus() as { API_URL: string; SECRET_KEY?: string; SERVICE_ROLE_KEY?: string };
  const database = createClient(status.API_URL, (status.SECRET_KEY ?? status.SERVICE_ROLE_KEY)!, { auth: { persistSession: false } });
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(`Couldn't clean up after the test: ${error.message}`);
  };

  if (importIds.length > 0) {
    // The hidden drafts of an import that a failed test left open.
    const { data, error } = await database.from("directory_import_items").select("activity_id").in("import_id", importIds).eq("mode", "NEW").in("status", ["READY", "SKIPPED"]);
    check({ error });
    const drafts = (data ?? []).map((d) => d.activity_id as string | null).filter((id) => id !== null);
    if (drafts.length > 0) check(await database.from("activities").delete().in("id", drafts));
    check(await database.from("directory_imports").delete().in("id", importIds));
  }
  check(await database.from("activities").delete().like("name", `%${stamp}%`));
  check(await database.from("directory_imports").delete().like("file_name", `%${stamp}%`));
}
