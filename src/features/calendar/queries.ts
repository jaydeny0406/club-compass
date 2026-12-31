import "server-only";
import { loadActivityRecords, loadCurrentYear, loadMyClubIds } from "@/features/activities/queries";
import { loadMyInterests } from "@/features/interest/queries";
import { loadSavedActivityIds } from "@/features/plans/queries";
import { loadDaysOff, loadSchoolHours } from "@/features/school-hours/queries";
import type { SchoolContext } from "@/lib/auth/session";
import { toCalendarClub, type CalendarData, type OwnEvent } from "@/lib/calendar/items";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** What someone switched off. Everything else is shown. */
export type CalendarSettings = { showSchool: boolean; hiddenClubs: string[] };

/** The signed-in person's own events (RLS: nobody else can read them, not even an administrator). */
async function loadOwnEvents(schoolId: string, userId: string): Promise<OwnEvent[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("personal_events")
    .select("id, title, kind, start_time, end_time, start_date, weekdays, end_date, skipped_dates, location")
    .eq("school_id", schoolId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return data.map((e) => ({
    id: e.id,
    title: e.title,
    kind: e.kind,
    start: e.start_time.slice(0, 5),
    end: e.end_time.slice(0, 5),
    date: e.start_date,
    weekdays: e.weekdays,
    until: e.end_date,
    skipped: e.skipped_dates,
    location: e.location,
  }));
}

async function loadSettings(schoolId: string, userId: string): Promise<CalendarSettings> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("calendar_settings")
    .select("show_school, hidden_activity_ids")
    .eq("school_id", schoolId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { showSchool: data?.show_school ?? true, hiddenClubs: data?.hidden_activity_ids ?? [] };
}

/** Everything on someone's calendar for the whole year, so that going to another week needs no loading. */
export async function loadCalendar({ school, user, role }: SchoolContext): Promise<{ data: CalendarData; settings: CalendarSettings }> {
  const [year, saved, interests, running, events, settings, schoolHours, daysOff] = await Promise.all([
    loadCurrentYear(school.id),
    loadSavedActivityIds(school.id, user.id),
    role === "STUDENT" ? loadMyInterests(school.id, user.id) : [],
    role === "STUDENT" ? new Set<string>() : loadMyClubIds(school.id, user.id),
    loadOwnEvents(school.id, user.id),
    loadSettings(school.id, user.id),
    loadSchoolHours(school.id),
    loadDaysOff(school.id),
  ]);
  // The clubs on the page "Saved Activities": the saved ones, and the ones a student is interested in.
  // Teachers also see the clubs they run, and those don't have to be published yet.
  const records = await loadActivityRecords(school.id, [...new Set([...saved, ...interests.map((i) => i.activityId), ...running])]);
  const clubs = [...records.values()]
    .filter((r) => !r.activity.isRetired && (r.profile.status === "PUBLISHED" || (running.has(r.activity.id) && r.profile.status !== "INACTIVE")))
    .map((r) => toCalendarClub(r, school.timezone, running.has(r.activity.id)))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { data: { year, events, clubs, schoolHours, daysOff }, settings };
}
