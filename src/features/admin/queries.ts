import "server-only";
// What the administrators' tools show. RLS limits all of it to the administrators of the school.
import { cache } from "react";
import type { WaitingEditor } from "@/features/activities/queries";
import type { LogEntry } from "@/lib/admin/history";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ClubRef = { id: string; name: string };
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** The administrator's own name, to sign the emails they send. */
export const loadMyName = cache(async (user: { id: string; email: string }): Promise<string> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("user_profiles").select("display_name").eq("id", user.id).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.display_name ?? user.email;
});

// ------------------------------------------------------------------------------------------------
// People
// ------------------------------------------------------------------------------------------------
export type StaffMember = { userId: string; name: string; email: string; isAdmin: boolean; isActive: boolean; clubs: ClubRef[] };

/** Teachers and administrators with an account: administrators first, and people without access last. */
export async function loadStaff(schoolId: string): Promise<StaffMember[]> {
  const supabase = await createSupabaseServerClient();
  const [members, staff] = await Promise.all([
    supabase
      .from("school_memberships")
      .select("user_id, role, is_active, user:user_profiles!inner(display_name, email)")
      .eq("school_id", schoolId)
      .in("role", ["STAFF", "ADMIN"]),
    supabase.from("activity_staff").select("user_id, activity:activities!inner(id, name)").eq("school_id", schoolId),
  ]);
  if (members.error) throw new Error(members.error.message);
  if (staff.error) throw new Error(staff.error.message);
  return members.data
    .map((m) => ({
      userId: m.user_id,
      name: m.user.display_name ?? m.user.email,
      email: m.user.email,
      isAdmin: m.role === "ADMIN",
      isActive: m.is_active,
      clubs: staff.data.filter((s) => s.user_id === m.user_id).map((s) => s.activity).sort(byName),
    }))
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || Number(b.isAdmin) - Number(a.isAdmin) || byName(a, b));
}

export type WaitingTeacher = WaitingEditor & { clubs: ClubRef[] };

/** Teachers who can edit a club as soon as they sign in for the first time, each one once. */
export async function loadWaitingTeachers(schoolId: string): Promise<WaitingTeacher[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activity_staff_invites")
    .select("email, invited_at, activity:activities!inner(id, name)")
    .eq("school_id", schoolId)
    .order("email");
  if (error) throw new Error(error.message);
  const teachers = new Map<string, WaitingTeacher>();
  for (const row of data) {
    const teacher = teachers.get(row.email) ?? { email: row.email, invitedAt: null, clubs: [] };
    teacher.clubs.push(row.activity);
    if (row.invited_at && (!teacher.invitedAt || row.invited_at > teacher.invitedAt)) teacher.invitedAt = row.invited_at;
    teachers.set(row.email, teacher);
  }
  return [...teachers.values()].map((t) => ({ ...t, clubs: t.clubs.sort(byName) }));
}

export type Student = { userId: string; name: string; email: string; isActive: boolean };
export const STUDENTS_PER_PAGE = 50;

/** One page of the students who have signed in, and how many there are. */
export async function loadStudents(schoolId: string, search: string, page: number): Promise<{ students: Student[]; total: number }> {
  const supabase = await createSupabaseServerClient();
  const from = (page - 1) * STUDENTS_PER_PAGE;
  let query = supabase
    .from("school_memberships")
    .select("user_id, is_active, user:user_profiles!inner(display_name, email)", { count: "exact" })
    .eq("school_id", schoolId)
    .eq("role", "STUDENT")
    .order("user(display_name)")
    .order("user_id")
    .range(from, from + STUDENTS_PER_PAGE - 1);
  if (search) {
    // In quotes, everything someone types is only text to look for.
    const like = `"%${search.replace(/[%_\\]/g, "\\$&").replace(/["\\]/g, "\\$&")}%"`;
    query = query.or(`display_name.ilike.${like},email.ilike.${like}`, { referencedTable: "user" });
  }
  const { data, error, count } = await query;
  // A page after the last one.
  if (error?.code === "PGRST103") return { students: [], total: 0 };
  if (error) throw new Error(error.message);
  return {
    students: data.map((m) => ({ userId: m.user_id, name: m.user.display_name ?? m.user.email, email: m.user.email, isActive: m.is_active })),
    total: count ?? 0,
  };
}

/** How many people are in each of the three lists. */
export async function countPeople(schoolId: string): Promise<{ staff: number; students: number }> {
  const supabase = await createSupabaseServerClient();
  const count = async (roles: ("STUDENT" | "STAFF" | "ADMIN")[]) => {
    const { count: n, error } = await supabase.from("school_memberships").select("user_id", { count: "exact", head: true }).eq("school_id", schoolId).in("role", roles);
    if (error) throw new Error(error.message);
    return n ?? 0;
  };
  const [staff, students] = await Promise.all([count(["STAFF", "ADMIN"]), count(["STUDENT"])]);
  return { staff, students };
}

// ------------------------------------------------------------------------------------------------
// Categories and formats, also the ones that aren't used anymore
// ------------------------------------------------------------------------------------------------
export type Group = { id: string; name: string; code: string; isActive: boolean; clubs: number };
export type CategoryGroup = Group & { colorKey: string };

export async function loadAllGroups(schoolId: string): Promise<{ categories: CategoryGroup[]; formats: Group[] }> {
  const supabase = await createSupabaseServerClient();
  const [categories, formats] = await Promise.all([
    supabase.from("categories").select("id, name, code, is_active, color_key, activity_categories(count)").eq("school_id", schoolId).order("sort_order").order("name"),
    supabase.from("activity_types").select("id, name, code, is_active, activities(count)").eq("school_id", schoolId).order("sort_order").order("name"),
  ]);
  if (categories.error) throw new Error(categories.error.message);
  if (formats.error) throw new Error(formats.error.message);
  const base = (g: { id: string; name: string; code: string; is_active: boolean }) => ({ id: g.id, name: g.name, code: g.code, isActive: g.is_active });
  return {
    categories: categories.data.map((c) => ({ ...base(c), colorKey: c.color_key, clubs: c.activity_categories[0]?.count ?? 0 })),
    formats: formats.data.map((f) => ({ ...base(f), clubs: f.activities[0]?.count ?? 0 })),
  };
}

// ------------------------------------------------------------------------------------------------
// The school
// ------------------------------------------------------------------------------------------------
export type SchoolSettings = { name: string; timezone: string; staffDomains: string[]; studentDomains: string[]; staffAdd: boolean; review: boolean };

export async function loadSchoolSettings(schoolId: string): Promise<SchoolSettings> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("schools")
    .select("name, timezone, staff_email_domains, student_email_domains, staff_can_create_activities, require_review")
    .eq("id", schoolId)
    .single();
  if (error) throw new Error(error.message);
  return {
    name: data.name,
    timezone: data.timezone,
    staffDomains: data.staff_email_domains,
    studentDomains: data.student_email_domains,
    staffAdd: data.staff_can_create_activities,
    review: data.require_review,
  };
}

// ------------------------------------------------------------------------------------------------
// History
// ------------------------------------------------------------------------------------------------
export async function loadClubName(schoolId: string, clubId: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("activities").select("name").eq("school_id", schoolId).eq("id", clubId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.name ?? null;
}

const ENTRIES_PER_PAGE = 50;

/** The newest entries first, of the whole school or of one club. `older` is where the next page starts. */
export async function loadHistory(schoolId: string, clubId: string | null, before: number | null): Promise<{ entries: LogEntry[]; older: number | null }> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("activity_log")
    .select(
      `id, created_at, action, detail, activity_id, activity_name,
       who:user_profiles!activity_log_user_id_fkey(display_name, email),
       about:user_profiles!activity_log_about_user_id_fkey(display_name, email)`,
    )
    .eq("school_id", schoolId)
    .order("id", { ascending: false })
    .limit(ENTRIES_PER_PAGE + 1);
  if (clubId) query = query.eq("activity_id", clubId);
  if (before) query = query.lt("id", before);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const nameOf = (person: { display_name: string | null; email: string } | null) => person?.display_name ?? person?.email ?? null;
  const entries = data.slice(0, ENTRIES_PER_PAGE).map((e) => ({
    id: e.id,
    at: e.created_at,
    action: e.action,
    detail: e.detail,
    who: nameOf(e.who),
    about: nameOf(e.about),
    club: e.activity_name === null ? null : { id: e.activity_id, name: e.activity_name },
  }));
  return { entries, older: data.length > ENTRIES_PER_PAGE ? entries.at(-1)!.id : null };
}
