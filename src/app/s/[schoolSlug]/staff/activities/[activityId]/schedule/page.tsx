import { redirect } from "next/navigation";

/** Spec route; the schedule editor lives in questionnaire step 5. */
export default async function Page({ params }: PageProps<"/s/[schoolSlug]/staff/activities/[activityId]/schedule">) {
  const { schoolSlug, activityId } = await params;
  redirect(`/s/${schoolSlug}/staff/activities/${activityId}/edit?step=5`);
}
