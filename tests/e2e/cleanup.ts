import { createClient } from "@supabase/supabase-js";
// @ts-expect-error - plain ESM module shared with the seed script
import { localSupabaseStatus } from "../../scripts/lib-supabase-status.mjs";

/**
 * Deletes what a test made on the local site, so test clubs don't pile up there. Only touches
 * activities and imports with the test's own stamp in the name, and the imports it names.
 */
export async function removeTestData(stamp: string, importIds: string[] = []) {
  if (!/^[a-z0-9]{8,}$/.test(stamp)) throw new Error("A stamp has to be unique to one test run.");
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
