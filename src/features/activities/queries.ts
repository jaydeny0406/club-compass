import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActivityRecord, CategoryRef, ProfileRow } from "@/lib/activities/records";
import { lacksEndTime, type ActivityEvent, type Meeting } from "@/lib/activities/schedule";
import type { ProfileStatus } from "@/lib/activities/catalog";
import { uncheckedSource, type Unchecked } from "@/lib/activities/page-check";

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
  id, school_id, slug, name, activity_type_id, tags, is_retired, updated_at,
  activity_type:activity_types!inner(name),
  activity_categories(is_primary, category:categories!inner(id, name, code, color_key)),
  activity_pictures(file_key),
  activity_profiles!inner(*, recurring_meetings(*), activity_events(*))
` as const;

type ActivityRow = {
  id: string;
  school_id: string;
  slug: string;
  name: string;
  activity_type_id: string;
  tags: string[];
  is_retired: boolean;
  updated_at: string;
  activity_type: { name: string };
  activity_categories: { is_primary: boolean; category: { id: string; name: string; code: string; color_key: string } }[];
  activity_pictures: { file_key: string }[];
  activity_profiles: (ProfileRow & { recurring_meetings: Meeting[]; activity_events: ActivityEvent[] })[];
};

function toRecord(row: ActivityRow, year: NonNullable<Awaited<ReturnType<typeof loadCurrentYear>>>): ActivityRecord | null {
  const withChildren = row.activity_profiles[0];
  if (!withChildren) return null;
  const { recurring_meetings, activity_events, ...profile } = withChildren;
  const picture = row.activity_pictures[0];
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
      activityTypeId: row.activity_type_id,
      typeName: row.activity_type.name,
      tags: row.tags,
      picture: picture ? { activityId: row.id, key: picture.file_key } : null,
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

/** Several current-year records at once, by activity id (the import's check screen). */
export async function loadActivityRecords(schoolId: string, activityIds: string[]): Promise<Map<string, ActivityRecord>> {
  const year = await loadCurrentYear(schoolId);
  if (!year || activityIds.length === 0) return new Map();
  const supabase = await createSupabaseServerClient();
  // The ids travel in a web address, which has a limited length, so ask in parts.
  const parts = Array.from({ length: Math.ceil(activityIds.length / 50) }, (_, i) => activityIds.slice(i * 50, (i + 1) * 50));
  const results = await Promise.all(
    parts.map((ids) =>
      supabase.from("activities").select(ACTIVITY_SELECT).eq("school_id", schoolId).in("id", ids).eq("activity_profiles.academic_year_id", year.id),
    ),
  );
  const records = new Map<string, ActivityRecord>();
  for (const { data, error } of results) {
    if (error) throw new Error(error.message);
    for (const row of data as unknown as ActivityRow[]) {
      const record = toRecord(row, year);
      if (record) records.set(row.id, record);
    }
  }
  return records;
}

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

/** Made by an import, and not published or handed to a teacher yet. */
export const isOpenImportDraft = (items: { mode: string; status: string }[]) =>
  items.some((i) => i.mode === "NEW" && i.status !== "PUBLISHED" && i.status !== "HANDED_OVER");

/** A teacher who gets access at their first sign-in, and when an administrator last wrote to them. */
export type WaitingEditor = { email: string; invitedAt: string | null };

export type ActivitySummary = {
  id: string;
  slug: string;
  name: string;
  typeName: string;
  status: ProfileStatus;
  updatedAt: string;
  lastVerifiedAt: string | null;
  primaryCategory: { name: string; colorKey: string } | null;
  hasPicture: boolean;
  /** Teachers whose access is turned off aren't in here. */
  maintainers: { name: string; email: string }[];
  /** Admins only; empty for everyone else. */
  waitingEditors: WaitingEditor[];
  /** Copied from last school year or from the school's document, and nobody has confirmed it since. */
  unchecked: Unchecked | null;
  /** A meeting that only has a start time, because the document didn't say when it ends. */
  lacksEndTime: boolean;
  /** A hidden draft of an import that isn't finished yet (admins only). */
  inOpenImport: boolean;
  /** Students who pressed "I'm interested" this year, and how many of them no teacher marked as added. */
  interested: number;
  toAdd: number;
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
       activity_pictures(file_key),
       activity_profiles(status, updated_at, last_verified_at, imported_at, carried_over_at, academic_year_id, recurring_meetings(start_time, end_time)),
       activity_staff_invites(email, invited_at),
       directory_import_items(mode, status),
       interested:activity_interests(count),
       to_add:activity_interests(count),
       ${staffEmbed}(user_id, title, user:user_profiles!activity_staff_user_id_fkey(display_name, email, school_memberships(school_id, is_active)))`,
    )
    .eq("school_id", schoolId)
    .eq("is_retired", false)
    .eq("activity_profiles.academic_year_id", year.id)
    .eq("interested.academic_year_id", year.id)
    .is("interested.withdrawn_at", null)
    .eq("to_add.academic_year_id", year.id)
    .is("to_add.withdrawn_at", null)
    .is("to_add.added_at", null)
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
    activity_pictures: { file_key: string }[];
    activity_profiles: {
      status: string;
      updated_at: string;
      last_verified_at: string | null;
      imported_at: string | null;
      carried_over_at: string | null;
      recurring_meetings: { start_time: string | null; end_time: string | null }[];
    }[];
    activity_staff_invites: { email: string; invited_at: string | null }[];
    directory_import_items: { mode: string; status: string }[];
    interested: { count: number }[];
    to_add: { count: number }[];
    activity_staff: {
      user_id: string;
      title: string | null;
      user: { display_name: string | null; email: string; school_memberships: { school_id: string; is_active: boolean }[] } | null;
    }[];
  };
  const hasAccess = (s: SummaryRow["activity_staff"][number]) => s.user?.school_memberships.find((m) => m.school_id === schoolId)?.is_active !== false;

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
      hasPicture: row.activity_pictures.length > 0,
      maintainers: row.activity_staff.filter(hasAccess).map((s) => ({ name: s.user?.display_name ?? s.user?.email ?? "Staff member", email: s.user?.email ?? "" })),
      waitingEditors: row.activity_staff_invites.map((i) => ({ email: i.email, invitedAt: i.invited_at })),
      unchecked: uncheckedSource(profile),
      lacksEndTime: (profile?.recurring_meetings ?? []).some(lacksEndTime),
      inOpenImport: profile?.status !== "PUBLISHED" && isOpenImportDraft(row.directory_import_items),
      interested: row.interested[0]?.count ?? 0,
      toAdd: row.to_add[0]?.count ?? 0,
    };
  });
}

export type Editors = {
  staff: { userId: string; name: string; email: string; hasAccess: boolean }[];
  waiting: WaitingEditor[];
  /** Everyone at the school who could be added, to choose from. */
  colleagues: { name: string | null; email: string }[];
};

/** The teachers who can edit an activity, and the ones who can once they sign in (for admins). */
export async function loadEditors(schoolId: string, activityId: string): Promise<Editors> {
  const supabase = await createSupabaseServerClient();
  const [staff, invites, members] = await Promise.all([
    supabase.from("activity_staff").select("user_id").eq("school_id", schoolId).eq("activity_id", activityId).order("created_at"),
    supabase.from("activity_staff_invites").select("email, invited_at").eq("school_id", schoolId).eq("activity_id", activityId).order("email"),
    supabase
      .from("school_memberships")
      .select("user_id, is_active, user:user_profiles!inner(display_name, email)")
      .eq("school_id", schoolId)
      .in("role", ["STAFF", "ADMIN"])
      .order("user(display_name)"),
  ]);
  if (staff.error) throw new Error(staff.error.message);
  if (invites.error) throw new Error(invites.error.message);
  if (members.error) throw new Error(members.error.message);
  return {
    staff: staff.data.map(({ user_id }) => {
      const member = members.data.find((m) => m.user_id === user_id);
      return { userId: user_id, name: member?.user.display_name ?? member?.user.email ?? "Staff member", email: member?.user.email ?? "", hasAccess: member?.is_active ?? false };
    }),
    waiting: invites.data.map((i) => ({ email: i.email, invitedAt: i.invited_at })),
    colleagues: members.data
      .filter((m) => m.is_active && !staff.data.some((s) => s.user_id === m.user_id))
      .map((m) => ({ name: m.user.display_name, email: m.user.email })),
  };
}

/** Whether students have ever seen this club. If not, an administrator can delete it. */
export async function wasEverPublished(schoolId: string, activityId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("activity_profiles").select("status, published_at").eq("school_id", schoolId).eq("activity_id", activityId);
  if (error) throw new Error(error.message);
  return data.some((p) => p.published_at !== null || p.status === "PUBLISHED");
}

/** The ids of the clubs a teacher or administrator runs. */
export async function loadMyClubIds(schoolId: string, userId: string): Promise<Set<string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("activity_staff").select("activity_id").eq("school_id", schoolId).eq("user_id", userId);
  if (error) throw new Error(error.message);
  return new Set(data.map((s) => s.activity_id));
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
