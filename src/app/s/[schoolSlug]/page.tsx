import { redirect } from "next/navigation";
import { requireMembership } from "@/lib/auth/session";
import { roleHomePath } from "@/lib/permissions/roles";

export default async function SchoolHome({ params }: PageProps<"/s/[schoolSlug]">) {
  const { schoolSlug } = await params;
  const { school, role } = await requireMembership(schoolSlug);
  redirect(roleHomePath(school.slug, role));
}
