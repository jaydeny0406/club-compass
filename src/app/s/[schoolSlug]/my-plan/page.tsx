import { permanentRedirect } from "next/navigation";

/** "My Plan" was renamed "Saved Activities" (2026-11-30); keep old links and bookmarks working. */
export default async function MyPlanRedirect({ params }: PageProps<"/s/[schoolSlug]/my-plan">) {
  const { schoolSlug } = await params;
  permanentRedirect(`/s/${schoolSlug}/saved`);
}
