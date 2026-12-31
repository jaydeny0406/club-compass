import "server-only";
import { cache } from "react";
import type { DayOff, SchoolHours } from "@/lib/calendar/items";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** When the school is open, from Monday to Friday. A day that isn't in the list has no school. */
export const loadSchoolHours = cache(async (schoolId: string): Promise<SchoolHours[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("school_hours").select("weekday, start_time, end_time").eq("school_id", schoolId).order("weekday");
  if (error) throw new Error(error.message);
  return data.map((h) => ({ weekday: h.weekday, start: h.start_time.slice(0, 5), end: h.end_time.slice(0, 5) }));
});

/** The days without school, in order. */
export const loadDaysOff = cache(async (schoolId: string): Promise<DayOff[]> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("school_days_off").select("id, name, first_date, last_date").eq("school_id", schoolId).order("first_date").order("name");
  if (error) throw new Error(error.message);
  return data.map((d) => ({ id: d.id, name: d.name, from: d.first_date, to: d.last_date }));
});
