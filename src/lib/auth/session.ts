import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createFailFast } from "@/lib/supabase/fail-fast";
import { canAccessArea, type AppRole, type PortalArea } from "@/lib/permissions/roles";

/**
 * Who is signed in, or null. When Supabase can't be reached, nobody can tell. That is an error, and
 * not a reason to send someone to the sign-in page, where what they typed would be lost.
 */
export const getCurrentUser = cache(async () => {
  const failFast = createFailFast();
  const supabase = await createSupabaseServerClient({ fetch: failFast.fetch });
  const result = await failFast.orElse(supabase.auth.getUser(), null);
  if (!result || isAuthRetryableFetchError(result.error)) {
    throw new Error("Can't reach Supabase. On your own computer: start Docker, then run “npm run db:start”.");
  }
  return result.data.user;
});

export type MyMembership = {
  schoolId: string;
  schoolSlug: string;
  schoolName: string;
  role: AppRole;
  isActive: boolean;
};

export const getMyMemberships = cache(async (): Promise<MyMembership[]> => {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("school_memberships")
    .select("role, is_active, school:schools!inner(id, slug, name)")
    .eq("user_id", user.id);
  if (error) throw new Error(`Could not load your schools: ${error.message}`);
  return (data ?? [])
    .map((m) => ({
      schoolId: m.school.id,
      schoolSlug: m.school.slug,
      schoolName: m.school.name,
      role: m.role,
      isActive: m.is_active,
    }))
    .sort((a, b) => a.schoolName.localeCompare(b.schoolName));
});

export type SchoolContext = {
  user: { id: string; email: string };
  school: {
    id: string;
    slug: string;
    name: string;
    timezone: string;
    staffCanCreateActivities: boolean;
    requireReview: boolean;
  };
  role: AppRole;
};

/** Signed-in user + school + active membership, or a redirect. */
export const requireMembership = cache(async (schoolSlug: string): Promise<SchoolContext> => {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/s/${schoolSlug}`)}`);

  const supabase = await createSupabaseServerClient();
  const [{ data: school, error }, memberships] = await Promise.all([
    supabase
      .from("schools")
      .select("id, slug, name, timezone, staff_can_create_activities, require_review")
      .eq("slug", schoolSlug)
      .maybeSingle(),
    getMyMemberships(),
  ]);
  if (error) throw new Error(`Could not load school: ${error.message}`);
  if (!school) notFound();

  const membership = memberships.find((m) => m.schoolId === school.id);
  if (!membership || !membership.isActive) redirect(`/no-access?school=${encodeURIComponent(schoolSlug)}`);

  return {
    user: { id: user.id, email: user.email ?? "" },
    school: {
      id: school.id,
      slug: school.slug,
      name: school.name,
      timezone: school.timezone,
      staffCanCreateActivities: school.staff_can_create_activities,
      requireReview: school.require_review,
    },
    role: membership.role,
  };
});

/** Like requireMembership, but also requires the role to be allowed in a portal area. */
export async function requireArea(schoolSlug: string, area: PortalArea): Promise<SchoolContext> {
  const ctx = await requireMembership(schoolSlug);
  if (!canAccessArea(ctx.role, area)) redirect(`/s/${schoolSlug}/denied?area=${area}`);
  return ctx;
}
