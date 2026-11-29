import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "My Activities" };

export default async function StaffHome({ params }: PageProps<"/s/[schoolSlug]/staff">) {
  const { schoolSlug } = await params;
  const { user, school } = await requireArea(schoolSlug, "staff");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("activity_staff")
    .select("title, activity:activities!inner(id, name)")
    .eq("user_id", user.id)
    .eq("school_id", school.id);

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold tracking-tight">My Activities</h1>
      {data && data.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.map((row) => (
            <li key={row.activity.id} className={`${cardClass} p-4`}>
              <p className="font-semibold">{row.activity.name}</p>
              {row.title ? <p className="text-sm text-ink-muted">{row.title}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted">You aren&apos;t assigned to any activities yet.</p>
      )}
    </div>
  );
}
