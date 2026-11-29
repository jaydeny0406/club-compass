import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { roleHomePath, safeNextPath, type AppRole } from "@/lib/permissions/roles";

/**
 * After any sign-in: claim school memberships from the verified email domain, then decide where
 * to send the user.
 */
export async function claimMembershipsAndRoute(next: string | null): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("claim_school_memberships");
  if (error) return "/login?error=claim";

  const active = (data ?? []).filter((m) => m.is_active);
  const safeNext = safeNextPath(next);
  if (safeNext && active.length > 0) return safeNext;
  if (active.length === 1) {
    const only = active[0]!;
    return roleHomePath(only.school_slug, only.role as AppRole);
  }
  if (active.length > 1) return "/";
  return "/no-access";
}
