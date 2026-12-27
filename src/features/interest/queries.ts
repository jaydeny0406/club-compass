import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadCurrentYear } from "@/features/activities/queries";

export type MyInterest = { activityId: string; name: string; grade: number; isNew: boolean; studentNumber: string; sentAt: string };

/** The clubs the signed-in student is interested in this school year, newest first. */
export const loadMyInterests = cache(async (schoolId: string, userId: string): Promise<MyInterest[]> => {
  const year = await loadCurrentYear(schoolId);
  if (!year) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activity_interests")
    .select("activity_id, student_name, grade, is_new, student_number, interested_at")
    .eq("school_id", schoolId)
    .eq("user_id", userId)
    .eq("academic_year_id", year.id)
    .is("withdrawn_at", null)
    .order("interested_at", { ascending: false });
  if (error) throw new Error(error.message);
  // The database makes sure that these answers are there as long as the student is interested.
  return data.map((i) => ({
    activityId: i.activity_id,
    name: i.student_name,
    grade: i.grade!,
    isNew: i.is_new!,
    studentNumber: i.student_number!,
    sentAt: i.interested_at,
  }));
});

/** What the "I'm interested" form starts with, so a second club takes only a moment. */
export type InterestStart = { email: string; name: string; grade: number | null; studentNumber: string; sent: MyInterest | null };

/** Doesn't need to know the club yet, so a page can load both at the same time. */
export async function loadInterestStart(schoolId: string, user: { id: string; email: string }): Promise<(activityId: string) => InterestStart> {
  const supabase = await createSupabaseServerClient();
  const [mine, account] = await Promise.all([
    loadMyInterests(schoolId, user.id),
    supabase.from("user_profiles").select("display_name").eq("id", user.id).maybeSingle(),
  ]);
  if (account.error) throw new Error(account.error.message);
  const { data } = account;
  return (activityId) => {
    const sent = mine.find((i) => i.activityId === activityId) ?? null;
    const known = sent ?? mine[0];
    return {
      email: user.email,
      name: known?.name ?? data?.display_name ?? "",
      grade: known?.grade ?? null,
      studentNumber: known?.studentNumber ?? "",
      sent,
    };
  };
}

export type InterestedStudent = {
  id: string;
  name: string;
  email: string;
  grade: number | null;
  isNew: boolean | null;
  studentNumber: string | null;
  interestedAt: string;
  addedAt: string | null;
  withdrawnAt: string | null;
};

/** Everyone who pressed "I'm interested" for one club (RLS: its teachers and the school's admins only). */
export async function loadInterestedStudents(schoolId: string, activityId: string, yearId: string): Promise<InterestedStudent[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activity_interests")
    .select("id, student_name, student_email, grade, is_new, student_number, interested_at, added_at, withdrawn_at")
    .eq("school_id", schoolId)
    .eq("activity_id", activityId)
    .eq("academic_year_id", yearId)
    .order("interested_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data.map((i) => ({
    id: i.id,
    name: i.student_name,
    email: i.student_email,
    grade: i.grade,
    isNew: i.is_new,
    studentNumber: i.student_number,
    interestedAt: i.interested_at,
    addedAt: i.added_at,
    withdrawnAt: i.withdrawn_at,
  }));
}
