import "server-only";
// Loads what the import pages and actions need. RLS limits all of it to the school's admins.
import { cache } from "react";
import { extraAnswers } from "@/features/activities/editor-data";
import { hasSchoolAccess, loadActivityRecords, loadCurrentYear, loadTaxonomy, type AccountAtSchool } from "@/features/activities/queries";
import { computeCompleteness } from "@/lib/activities/completeness";
import type { ProfileStatus } from "@/lib/activities/catalog";
import { primaryCategory, toFormValues, type ActivityRecord } from "@/lib/activities/records";
import { summarizeMeetings } from "@/lib/activities/schedule";
import type { SchoolContext } from "@/lib/auth/session";
import { todayInZone } from "@/lib/dates/zoned";
import { storable } from "@/lib/import/clean-text";
import { isOpenImportDraft, type ClubView, type ImportUse, type TeacherAccess, type TeacherView } from "@/lib/import/club-view";
import { isStaffAddress } from "@/lib/import/check-people";
import { answersRequired, compareWithSite, relevantNotices } from "@/lib/import/compare-site";
import type { SiteActivity } from "@/lib/import/place-club";
import type { ImportAnswers, ImportNotice, ImportTeacher, LeftOut, SchoolFacts } from "@/lib/import/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isId } from "@/lib/validation/fields";
import type { Database, Json } from "@/types/database";
import { toUsage, type Usage } from "./reader";

type Tables = Database["public"]["Tables"];
export type ImportStatus = Database["public"]["Enums"]["import_status"];

/** A list or object, ready to be saved, without characters the database refuses. */
export const toJson = (value: object) => storable(value) as NonNullable<Json>;

/** The school's own email domains: staff can get access, student addresses are taken out. */
export const loadDomains = cache(async (schoolId: string): Promise<{ staff: string[]; student: string[] }> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("schools").select("staff_email_domains, student_email_domains").eq("id", schoolId).single();
  if (error) throw new Error(error.message);
  return { staff: data.staff_email_domains, student: data.student_email_domains };
});

export async function loadSchoolFacts(school: SchoolContext["school"]): Promise<SchoolFacts> {
  const [domains, year, taxonomy] = await Promise.all([loadDomains(school.id), loadCurrentYear(school.id), loadTaxonomy(school.id)]);
  if (!year) throw new Error("This school has no current school year.");
  return {
    timeZone: school.timezone,
    today: todayInZone(school.timezone),
    yearStart: year.startDate,
    yearEnd: year.endDate,
    staffDomains: domains.staff,
    studentDomains: domains.student,
    formats: taxonomy.activityTypes.map(({ id, code }) => ({ id, code })),
    categories: taxonomy.categories.map(({ id, code }) => ({ id, code })),
  };
}

/** Pages a club in the document could already have. Hidden drafts of unfinished imports don't count. */
export async function loadSiteActivities(schoolId: string): Promise<SiteActivity[]> {
  const year = await loadCurrentYear(schoolId);
  if (!year) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .select(
      `id, name,
       activity_profiles!inner(status),
       activity_staff(user:user_profiles!activity_staff_user_id_fkey(email, school_memberships(school_id, is_active))),
       activity_staff_invites(email),
       directory_import_items(mode, status, import:directory_imports(status))`,
    )
    .eq("school_id", schoolId)
    .eq("is_retired", false)
    .eq("activity_profiles.academic_year_id", year.id)
    .order("created_at");
  if (error) throw new Error(error.message);

  type Row = {
    id: string;
    name: string;
    activity_profiles: { status: ProfileStatus }[];
    activity_staff: { user: ({ email: string } & AccountAtSchool) | null }[];
    activity_staff_invites: { email: string }[];
    directory_import_items: ImportUse[];
  };
  return (data as unknown as Row[])
    .filter((row) => !isOpenImportDraft(row.directory_import_items))
    .map((row) => ({
      id: row.id,
      name: row.name,
      status: row.activity_profiles[0]?.status ?? "DRAFT",
      // Someone whose access is turned off can't edit it, so the teacher in the document may be the new one.
      editorEmails: [...row.activity_staff.filter((s) => hasSchoolAccess(s.user, schoolId)).map((s) => s.user?.email), ...row.activity_staff_invites.map((i) => i.email)]
        .filter((email): email is string => Boolean(email))
        .map((email) => email.toLowerCase()),
    }));
}

// ------------------------------------------------------------------------------------------------
// The list of imports
// ------------------------------------------------------------------------------------------------
export type ImportListEntry = {
  id: string;
  fileName: string;
  status: ImportStatus;
  isPractice: boolean;
  createdAt: string;
  clubs: number;
  added: number;
  /** Hidden drafts that would be removed together with the import. */
  open: number;
};

export async function listImports(schoolId: string): Promise<ImportListEntry[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("directory_imports")
    .select("id, file_name, status, reader, created_at, directory_import_items(status)")
    .eq("school_id", schoolId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data.map((row) => {
    const added = row.directory_import_items.filter((i) => i.status === "PUBLISHED" || i.status === "HANDED_OVER").length;
    return {
      id: row.id,
      fileName: row.file_name,
      status: row.status,
      isPractice: row.reader === "PRACTICE",
      createdAt: row.created_at,
      clubs: row.directory_import_items.length,
      added,
      open: row.directory_import_items.length - added,
    };
  });
}

/** The unfinished import a hidden draft belongs to, so the editor can link back to it. */
export async function findOpenImport(schoolId: string, activityId: string): Promise<{ importId: string; itemId: string } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("directory_import_items")
    .select("id, import_id, mode, status, import:directory_imports(status)")
    .eq("school_id", schoolId)
    .eq("activity_id", activityId);
  if (error) throw new Error(error.message);
  const item = data.find((i) => isOpenImportDraft([i]));
  return item ? { importId: item.import_id, itemId: item.id } : null;
}

/** The newest import that still has something to do, for the admin pages. */
export async function findUnfinishedImport(schoolId: string): Promise<{ id: string; fileName: string } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("directory_imports")
    .select("id, file_name")
    .eq("school_id", schoolId)
    .neq("status", "DONE")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { id: data.id, fileName: data.file_name } : null;
}

// ------------------------------------------------------------------------------------------------
// One import, with every club as the check screen shows it
// ------------------------------------------------------------------------------------------------
export type ImportDetail = {
  id: string;
  fileName: string;
  status: ImportStatus;
  isPractice: boolean;
  createdAt: string;
  leftOut: LeftOut[];
  usage: Usage;
  clubs: ClubView[];
};

/** Enough for two lines on a card. */
const SUMMARY_SHOWN = 300;

type ItemRow = Pick<Tables["directory_import_items"]["Row"], "id" | "name" | "status" | "mode" | "activity_id" | "answers" | "teachers" | "notices" | "problem">;

export async function loadImport(schoolId: string, importId: string): Promise<ImportDetail | null> {
  if (!isId(importId)) return null;
  const supabase = await createSupabaseServerClient();
  const { data: row, error } = await supabase
    .from("directory_imports")
    .select("id, file_name, status, reader, created_at, left_out, usage, directory_import_items(id, name, status, mode, activity_id, answers, teachers, notices, problem, position)")
    .eq("school_id", schoolId)
    .eq("id", importId)
    .order("position", { referencedTable: "directory_import_items" })
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) return null;

  const items: ItemRow[] = row.directory_import_items;
  const activityIds = [...new Set(items.map((i) => i.activity_id).filter((id): id is string => id !== null))];
  const emails = [...new Set(items.flatMap((i) => (i.teachers as ImportTeacher[]).map((t) => t.email)).filter((e): e is string => Boolean(e)))];
  const [records, editors, accounts, domains] = await Promise.all([
    loadActivityRecords(schoolId, activityIds),
    loadEditors(schoolId),
    loadAccounts(schoolId, emails),
    loadDomains(schoolId),
  ]);

  return {
    id: row.id,
    fileName: row.file_name,
    status: row.status,
    isPractice: row.reader === "PRACTICE",
    createdAt: row.created_at,
    leftOut: row.left_out as LeftOut[],
    usage: toUsage(row.usage),
    clubs: items.map((item) => {
      const record = item.activity_id ? (records.get(item.activity_id) ?? null) : null;
      const access = (email: string | null): TeacherAccess => {
        const account = email ? accounts.get(email) : undefined;
        if (account === "off") return "off";
        return (email && item.activity_id && editors.get(`${item.activity_id} ${email}`)) || account || "first-sign-in";
      };
      const teachers = (item.teachers as ImportTeacher[]).map((t) => ({
        ...t,
        access: access(t.email),
        isStaff: t.email !== null && isStaffAddress(t.email, { staffDomains: domains.staff }),
      }));
      return toClubView(item, record, teachers);
    }),
  };
}

function toClubView(item: ItemRow, record: ActivityRecord | null, teachers: TeacherView[]): ClubView {
  const answers = item.answers as ImportAnswers | null;
  const isOpen = item.status === "READY";
  const existing = item.mode !== "NEW";
  const missing = isOpen && record ? computeCompleteness(toFormValues(record), extraAnswers(record)).missing : [];
  const comparison = isOpen && existing && record && answers ? compareWithSite(record, answers) : null;
  const notices = item.notices as ImportNotice[];
  const category = record ? primaryCategory(record) : null;
  return {
    id: item.id,
    name: record && !existing ? record.activity.name : item.name,
    // Its draft was deleted outside the import: it has to be read again.
    status: isOpen && !record ? "FAILED" : item.status,
    mode: item.mode,
    problem: isOpen && !record ? "The draft for this club is gone. Try again to make a new one." : item.problem,
    notices: comparison ? relevantNotices(notices, comparison, item.mode === "REPLACE") : notices,
    teachers,
    page: record
      ? {
          id: record.activity.id,
          slug: record.activity.slug,
          name: record.activity.name,
          status: record.profile.status,
          typeId: record.activity.activityTypeId,
          typeName: record.activity.typeName,
          categoryId: category?.id ?? null,
          categoryName: category?.name ?? null,
          colorKey: category?.colorKey ?? null,
          teamFormat: record.profile.team_format,
          schedule: summarizeMeetings(record.meetings, 3) ?? record.profile.schedule_notes,
          summary: record.profile.summary?.slice(0, SUMMARY_SHOWN) ?? null,
        }
      : null,
    missing: missing.filter((m) => !(existing && answers && answersRequired(m.key, answers))).map(({ label, step }) => ({ label, step })),
    comparison,
  };
}

/** Who can edit each page already, or will be able to once they sign in for the first time. */
async function loadEditors(schoolId: string): Promise<Map<string, "editor" | "waiting">> {
  const supabase = await createSupabaseServerClient();
  const [staff, invites] = await Promise.all([
    supabase.from("activity_staff").select("activity_id, user:user_profiles!activity_staff_user_id_fkey(email)").eq("school_id", schoolId),
    supabase.from("activity_staff_invites").select("activity_id, email").eq("school_id", schoolId),
  ]);
  if (staff.error) throw new Error(staff.error.message);
  if (invites.error) throw new Error(invites.error.message);
  return new Map([
    ...invites.data.map((i) => [`${i.activity_id} ${i.email}`, "waiting"] as const),
    ...staff.data.flatMap((s) => (s.user ? [[`${s.activity_id} ${s.user.email.toLowerCase()}`, "editor"] as const] : [])),
  ]);
}

/** Teachers who have signed in before, and whether their access is on. The others get it when they first sign in. */
async function loadAccounts(schoolId: string, emails: string[]): Promise<Map<string, "account" | "off">> {
  if (emails.length === 0) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("school_memberships")
    .select("is_active, user:user_profiles!school_memberships_user_id_fkey!inner(email)")
    .eq("school_id", schoolId)
    .in("role", ["STAFF", "ADMIN"]);
  if (error) throw new Error(error.message);
  return new Map(data.map((m) => [m.user.email.toLowerCase(), m.is_active ? "account" : "off"] as const));
}
