import { redirect } from "next/navigation";

/** Spec route; the events editor lives in questionnaire step 4. */
export default async function Page({ params }: PageProps<"/s/[schoolSlug]/staff/activities/[activityId]/events">) {
  const { schoolSlug, activityId } = await params;
  redirect(`/s/${schoolSlug}/staff/activities/${activityId}/edit?step=4`);
}
