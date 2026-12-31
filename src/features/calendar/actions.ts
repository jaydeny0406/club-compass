"use server";
// What everyone can change on their own calendar. The rows are looked up with the person's own
// rights, so an id of someone else's event finds nothing.
import { revalidatePath } from "next/cache";
import { formDataToObject } from "@/components/forms/fields";
import { describeDatabaseError } from "@/lib/activities/errors";
import { requireMembership } from "@/lib/auth/session";
import { firstDayFrom, stillSkipped, type OwnEvent } from "@/lib/calendar/items";
import { isCalendarDay } from "@/lib/calendar/week";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { calendarSettingsSchema, personalEventSchema, type PersonalEventInput } from "@/lib/validation/calendar";
import { isId } from "@/lib/validation/fields";
import { issuesToErrors } from "@/lib/validation/schedule";
import type { CalendarSettings } from "./queries";

type Refused = { ok: false; message?: string; errors?: Record<string, string> };
export type CalendarResult = { ok: true } | Refused;
/** With the days of the saved event, so the calendar can go to its week. */
export type SaveEventResult = { ok: true; id: string; days: Pick<OwnEvent, "date" | "weekdays" | "until" | "skipped"> } | Refused;

const GONE: Refused = { ok: false, message: "That event isn’t on your calendar anymore. Refresh the page and try again." };

function finish<T extends { ok: true }>(schoolSlug: string, error: { message: string } | null, result: T): T | Refused {
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}/calendar`);
  return result;
}

const saved = (id: string, event: PersonalEventInput) => ({
  ok: true as const,
  id,
  days: { date: event.start_date, weekdays: event.weekdays, until: event.end_date, skipped: event.skipped_dates },
});

/** Adds an event, or changes one: for an event that repeats, all of its days. */
export async function saveEventAction(schoolSlug: string, eventId: string | null, formData: FormData): Promise<SaveEventResult> {
  const ctx = await requireMembership(schoolSlug);
  if ((eventId !== null && !isId(eventId)) || !(formData instanceof FormData)) return GONE;
  const parsed = personalEventSchema.safeParse(formDataToObject(formData, ["weekdays", "skipped"]));
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const event = parsed.data;
  const supabase = await createSupabaseServerClient();

  if (eventId && event.weekdays.length > 0) {
    const { data: before, error } = await supabase
      .from("personal_events").select("start_date, weekdays, skipped_dates").eq("school_id", ctx.school.id).eq("id", eventId).maybeSingle();
    if (error) return { ok: false, message: describeDatabaseError(error) };
    if (!before) return GONE;
    // Days that were taken out stay out. "No, just once" forgets them, but the form still knows them until it is closed.
    const skipped = before.weekdays.length > 0 ? before.skipped_dates : event.skipped_dates;
    event.skipped_dates = stillSkipped(skipped, event.start_date, before.start_date);
    // Without any day left, it would never show up again, and nobody could delete it.
    if (event.end_date && firstDayFrom(event.start_date, event.weekdays, event.skipped_dates) > event.end_date) {
      return { ok: false, errors: { until: "You took out every day until then." } };
    }
  }

  const { data, error } = eventId
    ? await supabase.from("personal_events").update(event).eq("school_id", ctx.school.id).eq("id", eventId).select("id")
    : await supabase.from("personal_events").insert({ ...event, school_id: ctx.school.id, user_id: ctx.user.id }).select("id");
  if (data?.length === 0) return GONE;
  return finish(schoolSlug, error, saved(data?.[0]?.id ?? "", event));
}

/** "Only this day": that day becomes an event of its own. */
export async function changeEventDayAction(schoolSlug: string, eventId: string, day: string, formData: FormData): Promise<SaveEventResult> {
  await requireMembership(schoolSlug);
  if (!isId(eventId) || typeof day !== "string" || !isCalendarDay(day) || !(formData instanceof FormData)) return GONE;
  const parsed = personalEventSchema.safeParse({ ...formDataToObject(formData), repeats: "no" });
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const event = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("change_event_day", {
    p_event_id: eventId,
    p_day: day,
    p_title: event.title,
    p_kind: event.kind,
    p_date: event.start_date,
    p_start_time: event.start_time,
    p_end_time: event.end_time,
    p_location: event.location ?? "",
  });
  return finish(schoolSlug, error, saved(data ?? "", event));
}

/** Deletes an event, or only takes one day out of an event that repeats. */
export async function deleteEventAction(schoolSlug: string, eventId: string, day: string | null): Promise<CalendarResult> {
  await requireMembership(schoolSlug);
  if (!isId(eventId) || (day !== null && (typeof day !== "string" || !isCalendarDay(day)))) return GONE;
  const supabase = await createSupabaseServerClient();
  // Deleted already, in another tab? Then there is nothing left to do.
  const { error } = day
    ? await supabase.rpc("skip_event_day", { p_event_id: eventId, p_day: day })
    : await supabase.from("personal_events").delete().eq("id", eventId);
  return finish(schoolSlug, error, { ok: true });
}

/** Remembers what someone switched off, also for their other devices. */
export async function saveCalendarSettingsAction(schoolSlug: string, settings: CalendarSettings): Promise<CalendarResult> {
  const ctx = await requireMembership(schoolSlug);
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
