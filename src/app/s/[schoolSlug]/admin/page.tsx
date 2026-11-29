import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome({ params }: PageProps<"/s/[schoolSlug]/admin">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const supabase = await createSupabaseServerClient();
  const [{ data: members }, { count: activityCount }] = await Promise.all([
    supabase.from("school_memberships").select("role").eq("school_id", school.id).eq("is_active", true),
    supabase.from("activities").select("id", { count: "exact", head: true }).eq("school_id", school.id),
  ]);
  const byRole = (role: string) => (members ?? []).filter((m) => m.role === role).length;

  const stats = [
    ["Activities", activityCount ?? 0],
    ["Students", byRole("STUDENT")],
    ["Staff", byRole("STAFF")],
    ["Admins", byRole("ADMIN")],
  ] as const;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className={`${cardClass} p-4`}>
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="text-3xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
