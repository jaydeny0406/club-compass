import { requireArea } from "@/lib/auth/session";

/** Gate for the whole staff area. Each page also re-checks, and RLS is the final authority. */
export default async function StaffLayout({ children, params }: LayoutProps<"/s/[schoolSlug]/staff">) {
  const { schoolSlug } = await params;
  await requireArea(schoolSlug, "staff");
  return children;
}
