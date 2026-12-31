"use server";
// The categories and formats that clubs can have. Only administrators get past requireArea(), and the
// database checks it again.
import { revalidatePath } from "next/cache";
import { formDataToObject } from "@/components/forms/fields";
import { describeDatabaseError } from "@/lib/activities/errors";
import { codeFromName } from "@/lib/admin/codes";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient, type ServerSupabase } from "@/lib/supabase/server";
import { categorySchema, formatSchema } from "@/lib/validation/admin";
import { isId } from "@/lib/validation/fields";
import { issuesToErrors } from "@/lib/validation/schedule";

export type GroupKind = "category" | "format";
export type GroupResult = { ok: true } | { ok: false; message: string };
export type GroupFormResult = { ok: true } | { ok: false; message?: string; errors?: Record<string, string> };

const GONE = { ok: false as const, message: "That isn’t there anymore. Refresh the page and try again." };
const isRequest = (kind: unknown, id: unknown): kind is GroupKind => (kind === "category" || kind === "format") && isId(id);

function finish(schoolSlug: string, error: { message: string } | null | undefined): GroupResult {
  if (error) return { ok: false, message: describeDatabaseError(error) };
  revalidatePath(`/s/${schoolSlug}`, "layout");
  return { ok: true };
}

async function loadGroups(supabase: ServerSupabase, schoolId: string, kind: GroupKind) {
  const columns = "id, name, code, sort_order, is_active";
  const { data, error } =
    kind === "category"
      ? await supabase.from("categories").select(columns).eq("school_id", schoolId).order("sort_order").order("name")
      : await supabase.from("activity_types").select(columns).eq("school_id", schoolId).order("sort_order").order("name");
  if (error) throw new Error(error.message);
  return data;
}

type Change = { sort_order: number } | { is_active: boolean } | { name: string; color_key?: string };

async function change(supabase: ServerSupabase, schoolId: string, kind: GroupKind, id: string, values: Change) {
  return kind === "category"
    ? supabase.from("categories").update(values).eq("school_id", schoolId).eq("id", id).select("id")
    : supabase.from("activity_types").update(values).eq("school_id", schoolId).eq("id", id).select("id");
}

/** Adds one (without `id`), or changes its name and color. */
export async function saveGroupAction(schoolSlug: string, kind: GroupKind, id: string | null, answers: FormData): Promise<GroupFormResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isRequest(kind, id ?? school.id) || !(answers instanceof FormData)) return GONE;
  const values = formDataToObject(answers);
  const category = kind === "category" ? categorySchema.safeParse(values) : null;
  const parsed = category ?? formatSchema.safeParse(values);
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error.issues) };
  const group = parsed.data;

  const supabase = await createSupabaseServerClient();
  const groups = await loadGroups(supabase, school.id, kind);
  const same = groups.find((g) => g.id !== id && g.name.toLowerCase() === group.name.toLowerCase());
  if (same) return { ok: false, errors: { name: same.is_active ? "This name is taken already." : "This name is under “Not used anymore”. You can bring it back there." } };
  if (id) {
    const { data, error } = await change(supabase, school.id, kind, id, group);
    return data?.length === 0 ? GONE : finish(schoolSlug, error);
  }
  const place = { school_id: school.id, code: codeFromName(group.name, groups.map((g) => g.code)), sort_order: Math.max(0, ...groups.map((g) => g.sort_order)) + 10 };
  const { error } = category?.success ? await supabase.from("categories").insert({ ...category.data, ...place }) : await supabase.from("activity_types").insert({ ...group, ...place });
  return finish(schoolSlug, error);
}

/** One place up or down in the list. */
export async function moveGroupAction(schoolSlug: string, kind: GroupKind, id: string, up: boolean): Promise<GroupResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isRequest(kind, id)) return GONE;
  const supabase = await createSupabaseServerClient();
  const groups = (await loadGroups(supabase, school.id, kind)).filter((g) => g.is_active);
  const from = groups.findIndex((g) => g.id === id);
  const to = from + (up === true ? -1 : 1);
  if (from < 0) return GONE;
  if (!groups[to]) return { ok: true };
  [groups[from], groups[to]] = [groups[to], groups[from]!];
  // Numbered from the start, so that no two of them are ever equal.
  const renumbered = groups.map((g, i) => ({ ...g, place: (i + 1) * 10 })).filter((g) => g.place !== g.sort_order);
  const results = await Promise.all(renumbered.map((g) => change(supabase, school.id, kind, g.id, { sort_order: g.place })));
  return finish(schoolSlug, results.find((r) => r.error)?.error);
}

/** Takes one away. Its clubs move to another one first. */
export async function retireGroupAction(schoolSlug: string, kind: GroupKind, id: string, moveTo: string | null): Promise<GroupResult> {
  await requireArea(schoolSlug, "admin");
  if (!isRequest(kind, id) || (moveTo !== null && !isId(moveTo))) return GONE;
  const supabase = await createSupabaseServerClient();
  const p_move_to = moveTo ?? undefined;
  const { error } = kind === "category" ? await supabase.rpc("retire_category", { p_category_id: id, p_move_to }) : await supabase.rpc("retire_activity_type", { p_type_id: id, p_move_to });
  return finish(schoolSlug, error);
}

export async function bringBackGroupAction(schoolSlug: string, kind: GroupKind, id: string): Promise<GroupResult> {
  const { school } = await requireArea(schoolSlug, "admin");
  if (!isRequest(kind, id)) return GONE;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await change(supabase, school.id, kind, id, { is_active: true });
  return data?.length === 0 ? GONE : finish(schoolSlug, error);
}
