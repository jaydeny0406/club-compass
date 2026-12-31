"use server";
// The school's hours and days off, which fill in every student's calendar. Only administrators get
// past requireArea(), and the database checks it again.
import { revalidatePath } from "next/cache";
import { formDataToObject } from "@/components/forms/fields";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dayOffSchema, schoolHoursSchema } from "@/lib/validation/calendar";
import { isId } from "@/lib/validation/fields";
import { issuesToErrors } from "@/lib/validation/schedule";

export type HoursResult = { ok: true } | { ok: false; message?: string; errors?: Record<string, string> };

const GONE: HoursResult = { ok: false, message: "That day off isn’t there anymore. Refresh the page and try again." };

function finish(schoolSlug: string, error: { message: string } | null): HoursResult {
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}/admin`, "layout");
  return { ok: true };
}

/** The same hours for one or more weekdays, or no school on them. */
export async function saveSchoolHoursAction(schoolSlug: string, formData: FormData): Promise<HoursResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!(formData instanceof FormData)) return GONE;
  const parsed = schoolHoursSchema.safeParse(formDataToObject(formData, ["weekdays"]));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const { weekdays, hours } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = hours
    ? await supabase.from("school_hours").upsert(weekdays.map((weekday) => ({ school_id: school.id, weekday, ...hours })))
    : await supabase.from("school_hours").delete().eq("school_id", school.id).in("weekday", weekdays);
  return finish(schoolSlug, error);
}

/** Adds a day off, or changes one. */
export async function saveDayOffAction(schoolSlug: string, dayOffId: string | null, formData: FormData): Promise<HoursResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if ((dayOffId !== null && !isId(dayOffId)) || !(formData instanceof FormData)) return GONE;
  const parsed = dayOffSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const table = (await createSupabaseServerClient()).from("school_days_off");
  const { data, error } = dayOffId
    ? await table.update(parsed.data).eq("school_id", school.id).eq("id", dayOffId).select("id")
    : await table.insert({ ...parsed.data, school_id: school.id }).select("id");
  if (data?.length === 0) return GONE;
  return finish(schoolSlug, error);
}

export async function deleteDayOffAction(schoolSlug: string, dayOffId: string): Promise<HoursResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isId(dayOffId)) return GONE;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("school_days_off").delete().eq("school_id", school.id).eq("id", dayOffId);
  return finish(schoolSlug, error);
}
