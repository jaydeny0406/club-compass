"use server";
// The school year and the school's settings. Only administrators get past requireArea(), and the database
// checks it again.
import { revalidatePath } from "next/cache";
import { formDataToObject } from "@/components/forms/fields";
import { describeDatabaseError } from "@/lib/activities/errors";
import { schoolYearName } from "@/lib/admin/school-year";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { schoolSettingsSchema, schoolYearSchema } from "@/lib/validation/admin";
import { issuesToErrors } from "@/lib/validation/schedule";

export type SchoolResult = { ok: true; message: string } | { ok: false; message?: string; errors?: Record<string, string> };

const readForm = (answers: unknown) => (answers instanceof FormData ? formDataToObject(answers) : {});

function finish(schoolSlug: string, error: { message: string } | null, message: string): SchoolResult {
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}`, "layout");
  return { ok: true, message };
}

/** Corrects the first and last day of the current school year. */
export async function changeSchoolYearAction(schoolSlug: string, answers: FormData): Promise<SchoolResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  const parsed = schoolYearSchema.safeParse(readForm(answers));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("change_school_year", { p_school_id: school.id, p_first_day: parsed.data.first_day, p_last_day: parsed.data.last_day });
  return finish(schoolSlug, error, "Saved.");
}

/** Starts the next school year, or the first one of a new school. There is no way back. */
export async function startSchoolYearAction(schoolSlug: string, answers: FormData): Promise<SchoolResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  const parsed = schoolYearSchema.safeParse(readForm(answers));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const { first_day, last_day } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data: clubs, error } = await supabase.rpc("start_school_year", { p_school_id: school.id, p_first_day: first_day, p_last_day: last_day });
  const cameAlong = clubs ? ` ${clubs} ${clubs === 1 ? "club page" : "club pages"} came along. Ask the teachers to check them.` : "";
  return finish(schoolSlug, error, `The school year ${schoolYearName(first_day, last_day)} has started.${cameAlong}`);
}

export async function saveSettingsAction(schoolSlug: string, answers: FormData): Promise<SchoolResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  const parsed = schoolSettingsSchema.safeParse(readForm(answers));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("schools").update(parsed.data).eq("id", school.id);
  return finish(schoolSlug, error, "Saved.");
}
