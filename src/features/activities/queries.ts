import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActivityRecord, CategoryRef, ProfileRow } from "@/lib/activities/records";
import type { ActivityEvent, Meeting } from "@/lib/activities/schedule";
import type { ProfileStatus } from "@/lib/activities/catalog";

export type Taxonomy = {
  activityTypes: { id: string; name: string; code: string }[];
  categories: { id: string; name: string; code: string; colorKey: string }[];
};

export const loadTaxonomy = cache(async (schoolId: string): Promise<Taxonomy> => {
  const supabase = await createSupabaseServerClient();
  const [types, categories] = await Promise.all([
    supabase.from("activity_types").select("id, name, code").eq("school_id", schoolId).eq("is_active", true).order("sort_order"),
    supabase.from("categories").select("id, name, code, color_key").eq("school_id", schoolId).eq("is_active", true).order("sort_order"),
  ]);
  if (types.error) throw new Error(types.error.message);
  if (categories.error) throw new Error(categories.error.message);
  return {
    activityTypes: types.data,
    categories: categories.data.map((c) => ({ id: c.id, name: c.name, code: c.code, colorKey: c.color_key })),
  };
});

export const loadCurrentYear = cache(async (schoolId: string) => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("academic_years")
    .select("id, label, start_date, end_date")
    .eq("school_id", schoolId)
    .eq("is_current", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { id: data.id, label: data.label, startDate: data.start_date, endDate: data.end_date } : null;
});

const ACTIVITY_SELECT = `
  id, school_id, slug, name, short_name, activity_type_id, tags, is_retired, updated_at,
  activity_type:activity_types!inner(name),
  activity_categories(is_primary, category:categories!inner(id, name, code, color_key)),
  activity_profiles!inner(*, recurring_meetings(*), activity_events(*))
` as const;

type ActivityRow = {
  id: string;
  school_id: string;
  slug: string;
  name: string;
  short_name: string | null;
  activity_type_id: string;
  tags: string[];
  is_retired: boolean;
  updated_at: string;
  activity_type: { name: string };
  activity_categories: { is_primary: boolean; category: { id: string; name: string; code: string; color_key: string } }[];
  activity_profiles: (ProfileRow & { recurring_meetings: Meeting[]; activity_events: ActivityEvent[] })[];
};

function toRecord(row: ActivityRow, year: NonNullable<Awaited<ReturnType<typeof loadCurrentYear>>>): ActivityRecord | null {
  const withChildren = row.activity_profiles[0];
  if (!withChildren) return null;
  const { recurring_meetings, activity_events, ...profile } = withChildren;
  const categories: CategoryRef[] = row.activity_categories.map((ac) => ({
    id: ac.category.id,
    name: ac.category.name,
    code: ac.category.code,
    colorKey: ac.category.color_key,
    isPrimary: ac.is_primary,
  }));
  return {
    activity: {
      id: row.id,
      schoolId: row.school_id,
      slug: row.slug,
      name: row.name,
      shortName: row.short_name,
      activityTypeId: row.activity_type_id,
      typeName: row.activity_type.name,
      tags: row.tags,
      isRetired: row.is_retired,
      updatedAt: row.updated_at,
    },
    categories,
    profile,
    meetings: [...recurring_meetings].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)),
    events: [...activity_events].sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    year,
  };
}

/** Current-year record by id. Returns null when RLS hides it or it does not exist. */
export const loadActivityRecord = cache(async (schoolId: string, activityId: string): Promise<ActivityRecord | null> => {
  if (!/^[0-9a-f-]{36}$/i.test(activityId)) return null;
  const year = await loadCurrentYear(schoolId);
  if (!year) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_SELECT)
    .eq("school_id", schoolId)
    .eq("id", activityId)
    .eq("activity_profiles.academic_year_id", year.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toRecord(data as unknown as ActivityRow, year) : null;
});

/** Published, current-year record by slug for the student page. */
export const loadPublishedActivity = cache(async (schoolId: string, slug: string): Promise<ActivityRecord | null> => {
  const year = await loadCurrentYear(schoolId);
  if (!year) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_SELECT)
    .eq("school_id", schoolId)
    .eq("slug", slug)
    .eq("is_retired", false)
    .eq("activity_profiles.academic_year_id", year.id)
    .eq("activity_profiles.status", "PUBLISHED")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toRecord(data as unknown as ActivityRow, year) : null;
});

/** All published current-year activities (Milestone 4 adds search, filters and sorting). */
export const listPublishedActivities = cache(async (schoolId: string): Promise<ActivityRecord[]> => {
  const year = await loadCurrentYear(schoolId);
  if (!year) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_SELECT)
    .eq("school_id", schoolId)
    .eq("is_retired", false)
    .eq("activity_profiles.academic_year_id", year.id)
    .eq("activity_profiles.status", "PUBLISHED")
    .order("name");
  if (error) throw new Error(error.message);
  return (data as unknown as ActivityRow[]).map((r) => toRecord(r, year)).filter((r): r is ActivityRecord => r !== null);
});

export type ActivitySummary = {
  id: string;
  slug: string;
  name: string;
  typeName: string;
  status: ProfileStatus;
  updatedAt: string;
  lastVerifiedAt: string | null;
  primaryCategory: { name: string; colorKey: string } | null;
  maintainers: string[];
};

async function listSummaries(schoolId: string, onlyUserId: string | null): Promise<ActivitySummary[]> {
  const year = await loadCurrentYear(schoolId);
  if (!year) return [];
  const supabase = await createSupabaseServerClient();
  const staffEmbed = onlyUserId ? "activity_staff!inner" : "activity_staff";
  let query = supabase
    .from("activities")
    .select(
      `id, slug, name, updated_at,
       activity_type:activity_types!inner(name),
       activity_categories(is_primary, category:categories!inner(name, color_key)),
       activity_profiles(status, updated_at, last_verified_at, academic_year_id),
       ${staffEmbed}(user_id, title, user:user_profiles!activity_staff_user_id_fkey(display_name, email))`,
    )
    .eq("school_id", schoolId)
    .eq("is_retired", false)
    .eq("activity_profiles.academic_year_id", year.id)
    .order("name");
  if (onlyUserId) query = query.eq("activity_staff.user_id", onlyUserId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  type SummaryRow = {
    id: string;
    slug: string;
    name: string;
    updated_at: string;
    activity_type: { name: string };
    activity_categories: { is_primary: boolean; category: { name: string; color_key: string } }[];
    activity_profiles: { status: string; updated_at: string; last_verified_at: string | null }[];
    activity_staff: { user_id: string; title: string | null; user: { display_name: string | null; email: string } | null }[];
  };

  return ((data ?? []) as unknown as SummaryRow[]).map((row) => {
    const profile = row.activity_profiles[0];
    const primary = row.activity_categories.find((c) => c.is_primary)?.category ?? null;
    const latest = [row.updated_at, profile?.updated_at].filter(Boolean).sort().at(-1) ?? row.updated_at;
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      typeName: row.activity_type.name,
      status: (profile?.status ?? "SETUP") as ProfileStatus,
      updatedAt: latest,
      lastVerifiedAt: profile?.last_verified_at ?? null,
      primaryCategory: primary ? { name: primary.name, colorKey: primary.color_key } : null,
      maintainers: row.activity_staff.map((s) => s.user?.display_name ?? s.user?.email ?? "Staff member"),
    };
  });
}

/** Activities the signed-in staff member maintains. */
export const listMyActivities = cache((schoolId: string, userId: string) => listSummaries(schoolId, userId));

/** Every activity in the school (admins; RLS limits staff to their own). */
export const listSchoolActivities = cache((schoolId: string) => listSummaries(schoolId, null));

/**
 * True when the signed-in user may edit the activity (admin of the school, or an assigned
 * maintainer). Mirrors private.can_edit_activity(); the database still enforces it.
 */
export const canEditActivity = cache(async (schoolId: string, role: string, userId: string, activityId: string) => {
  if (role === "ADMIN") return true;
  if (role !== "STAFF") return false;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activity_staff")
    .select("activity_id")
    .eq("school_id", schoolId)
    .eq("activity_id", activityId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
});

/** Current-year record only when the user can edit it. */
export async function loadEditableRecord(
  ctx: { school: { id: string }; role: string; user: { id: string } },
  activityId: string,
): Promise<ActivityRecord | null> {
  const record = await loadActivityRecord(ctx.school.id, activityId);
  if (!record) return null;
  return (await canEditActivity(ctx.school.id, ctx.role, ctx.user.id, activityId)) ? record : null;
}
