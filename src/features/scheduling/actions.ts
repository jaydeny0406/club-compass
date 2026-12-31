"use server";
import { revalidatePath } from "next/cache";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { describeDatabaseError } from "@/lib/activities/errors";
import { lacksEndTime } from "@/lib/activities/schedule";
import { isId } from "@/lib/validation/fields";
import { eventSchema, issuesToErrors, meetingSchema, meetingWithoutEndSchema } from "@/lib/validation/schedule";
import { loadEditableRecord } from "@/features/activities/queries";

export type ScheduleActionResult =
  | { ok: true; message: string; id?: string }
  | { ok: false; message: string; errors?: Record<string, string> };

const DENIED: ScheduleActionResult = { ok: false, message: "You don't have permission to change this activity." };

function revalidate(schoolSlug: string, activitySlug: string) {
  revalidatePath(`/s/${schoolSlug}/staff`, "layout");
  revalidatePath(`/s/${schoolSlug}/explore`);
  revalidatePath(`/s/${schoolSlug}/activities/${activitySlug}`);
}

const isUuid = (v: string | null) => v === null || isId(v);

export async function saveMeetingAction(
  schoolSlug: string,
  activityId: string,
  meetingId: string | null,
  values: Record<string, unknown>,
): Promise<ScheduleActionResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (!isUuid(meetingId)) return DENIED;
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) return DENIED;

  // A meeting imported without an end time can still be edited before someone knows it.
  const stored = record.meetings.find((m) => m.id === meetingId);
  const parsed = (stored && lacksEndTime(stored) ? meetingWithoutEndSchema : meetingSchema).safeParse(values);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted answers.", errors: issuesToErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  if (meetingId) {
    const { data, error } = await supabase
      .from("recurring_meetings")
      .update(parsed.data)
      .eq("id", meetingId)
      .eq("profile_id", record.profile.id)
      .select("id");
    if (error) return { ok: false, message: describeDatabaseError(error) };
    if (!data?.length) return DENIED;
  } else {
    const nextOrder = record.meetings.reduce((max, m) => Math.max(max, m.sort_order), 0) + 1;
    const { data, error } = await supabase
      .from("recurring_meetings")
      .insert({
        ...parsed.data,
        school_id: ctx.school.id,
        activity_id: activityId,
        profile_id: record.profile.id,
        sort_order: nextOrder,
      })
      .select("id")
      .single();
    if (error) return { ok: false, message: describeDatabaseError(error) };
    meetingId = data.id;
  }
  revalidate(schoolSlug, record.activity.slug);
  return { ok: true, message: "Meeting time saved.", id: meetingId };
}

export async function deleteMeetingAction(schoolSlug: string, activityId: string, meetingId: string): Promise<ScheduleActionResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (!isUuid(meetingId)) return DENIED;
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) return DENIED;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("recurring_meetings")
    .delete()
    .eq("id", meetingId)
    .eq("profile_id", record.profile.id)
    .select("id");
  if (error) return { ok: false, message: describeDatabaseError(error) };
  if (!data?.length) return DENIED;
  revalidate(schoolSlug, record.activity.slug);
  return { ok: true, message: "Meeting time removed." };
}

export async function saveEventAction(
  schoolSlug: string,
  activityId: string,
  eventId: string | null,
  values: Record<string, unknown>,
): Promise<ScheduleActionResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (!isUuid(eventId)) return DENIED;
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) return DENIED;

  const parsed = eventSchema(ctx.school.timezone).safeParse(values);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted answers.", errors: issuesToErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  if (eventId) {
    const { data, error } = await supabase
      .from("activity_events")
      .update(parsed.data)
      .eq("id", eventId)
      .eq("profile_id", record.profile.id)
      .select("id");
    if (error) return { ok: false, message: describeDatabaseError(error) };
    if (!data?.length) return DENIED;
  } else {
    const { data, error } = await supabase
      .from("activity_events")
      .insert({
        ...parsed.data,
        school_id: ctx.school.id,
        activity_id: activityId,
        profile_id: record.profile.id,
      })
      .select("id")
      .single();
    if (error) return { ok: false, message: describeDatabaseError(error) };
    eventId = data.id;
  }
  revalidate(schoolSlug, record.activity.slug);
  return { ok: true, message: "Event saved.", id: eventId };
}

export async function deleteEventAction(schoolSlug: string, activityId: string, eventId: string): Promise<ScheduleActionResult> {
  const ctx = await requireArea(schoolSlug, "staff");
  if (!isUuid(eventId)) return DENIED;
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) return DENIED;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activity_events")
    .delete()
    .eq("id", eventId)
    .eq("profile_id", record.profile.id)
    .select("id");
  if (error) return { ok: false, message: describeDatabaseError(error) };
  if (!data?.length) return DENIED;
  revalidate(schoolSlug, record.activity.slug);
  return { ok: true, message: "Event removed." };
}
