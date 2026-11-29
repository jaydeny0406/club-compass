import { redirect } from "next/navigation";
import { requireArea } from "@/lib/auth/session";

export default async function StaffHome({ params }: PageProps<"/s/[schoolSlug]/staff">) {
  const { schoolSlug } = await params;
  await requireArea(schoolSlug, "staff");
  redirect(`/s/${schoolSlug}/staff/activities`);
}
