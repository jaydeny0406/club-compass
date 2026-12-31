"use server";
// What a student can change on their own calendar. The rows are looked up with the student's own
// rights, so an id of someone else's event finds nothing.
import { revalidatePath } from "next/cache";
import { formDataToObject } from "@/components/forms/fields";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireArea, type SchoolContext } from "@/lib/auth/session";
import type { OwnEvent } from "@/lib/calendar/items";
import { isCalendarDay } from "@/lib/calendar/week";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { calendarSettingsSchema, personalEventSchema, type PersonalEventInput } from "@/lib/validation/calendar";
import { isId } from "@/lib/validation/fields";
import { issuesToErrors } from "@/lib/validation/schedule";
import type { CalendarSettings } from "./queries";

type Refused = { ok: false; message?: string; errors?: Record<string, string> };
export type CalendarResult = { ok: true } | Refused;
/** With the days of the saved event, so the calendar can go to its week. */
export type SaveEventResult = { ok: true; days: Pick<OwnEvent, "date" | "weekdays" | "until"> } | Refused;

const GONE: Refused = { ok: false, message: "That event isn’t on your calendar anymore. Refresh the page and try again." };
const STUDENTS_ONLY: Refused = { ok: false, message: "Only students have a calendar." };

/** Teachers and administrators can open the student pages, but have no calendar. */
async function requireStudent(schoolSlug: string): Promise<SchoolContext | null> {
  const ctx = await requireArea(schoolSlug, "student");
  return ctx.role === "STUDENT" ? ctx : null;
}

function finish<T extends { ok: true }>(schoolSlug: string, error: { message: string } | null, result: T): T | Refused {
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}/calendar`);
  return result;
}

const saved = (event: PersonalEventInput) => ({ ok: true as const, days: { date: event.start_date, weekdays: event.weekdays, until: event.end_date } });

/** Adds an event, or changes one: for an event that repeats, all of its days. */
export async function saveEventAction(schoolSlug: string, eventId: string | null, formData: FormData): Promise<SaveEventResult> {
  const ctx = await requireStudent(schoolSlug);
  if (!ctx) return STUDENTS_ONLY;
  if ((eventId !== null && !isId(eventId)) || !(formData instanceof FormData)) return GONE;
  const parsed = personalEventSchema.safeParse(formDataToObject(formData, ["weekdays"]));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const event = parsed.data;
  const table = (await createSupabaseServerClient()).from("personal_events");
  const { data, error } = eventId
    ? await table
        // Days that were taken out stay out, unless it doesn't repeat anymore.
        .update(event.weekdays.length > 0 ? event : { ...event, skipped_dates: [] })
        .eq("school_id", ctx.school.id)
        .eq("id", eventId)
        .select("id")
    : await table.insert({ ...event, school_id: ctx.school.id, user_id: ctx.user.id }).select("id");
  if (data?.length === 0) return GONE;
  return finish(schoolSlug, error, saved(event));
}

/** "Only this day": that day becomes an event of its own. */
export async function changeEventDayAction(schoolSlug: string, eventId: string, day: string, formData: FormData): Promise<SaveEventResult> {
  if (!(await requireStudent(schoolSlug))) return STUDENTS_ONLY;
  if (!isId(eventId) || typeof day !== "string" || !isCalendarDay(day) || !(formData instanceof FormData)) return GONE;
  const parsed = personalEventSchema.safeParse({ ...formDataToObject(formData), repeats: "no" });
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const event = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("change_event_day", {
    p_event_id: eventId,
    p_day: day,
    p_title: event.title,
    p_kind: event.kind,
    p_date: event.start_date,
    p_start_time: event.start_time,
    p_end_time: event.end_time,
    p_location: event.location ?? "",
  });
  return finish(schoolSlug, error, saved(event));
}

/** Deletes an event, or only takes one day out of an event that repeats. */
export async function deleteEventAction(schoolSlug: string, eventId: string, day: string | null): Promise<CalendarResult> {
  if (!(await requireStudent(schoolSlug))) return STUDENTS_ONLY;
  if (!isId(eventId) || (day !== null && (typeof day !== "string" || !isCalendarDay(day)))) return GONE;
  const supabase = await createSupabaseServerClient();
  // Deleted already, in another tab? Then there is nothing left to do.
  const { error } = day
    ? await supabase.rpc("skip_event_day", { p_event_id: eventId, p_day: day })
    : await supabase.from("personal_events").delete().eq("id", eventId);
  return finish(schoolSlug, error, { ok: true });
}

/** Remembers what the student switched off, also for their other devices. */
export async function saveCalendarSettingsAction(schoolSlug: string, settings: CalendarSettings): Promise<CalendarResult> {
  const ctx = await requireStudent(schoolSlug);
  if (!ctx) return STUDENTS_ONLY;
  const parsed = calendarSettingsSchema.safeParse(settings);
  if (!parsed.success) return { ok: false, message: "That couldn’t be saved. Refresh the page and try again." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("calendar_settings").upsert({
    school_id: ctx.school.id,
    user_id: ctx.user.id,
    show_school: parsed.data.showSchool,
    hidden_activity_ids: parsed.data.hiddenClubs,
  });
  return finish(schoolSlug, error, { ok: true });
}
