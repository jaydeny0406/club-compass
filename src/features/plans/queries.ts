import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Ids of activities the signed-in user saved at this school (RLS: only their own rows). */
export const loadSavedActivityIds = cache(async (schoolId: string, userId: string): Promise<Set<string>> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("student_plan_activities")
    .select("activity_id, added_at")
    .eq("school_id", schoolId)
    .eq("user_id", userId)
    .order("added_at", { ascending: false });
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((r) => r.activity_id));
});
