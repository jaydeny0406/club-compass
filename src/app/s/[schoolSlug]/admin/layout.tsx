import { requireArea } from "@/lib/auth/session";

/** Gate for the whole admin area. Each page also re-checks, and RLS is the final authority. */
export default async function AdminLayout({ children, params }: LayoutProps<"/s/[schoolSlug]/admin">) {
  const { schoolSlug } = await params;
  await requireArea(schoolSlug, "admin");
  return children;
}
