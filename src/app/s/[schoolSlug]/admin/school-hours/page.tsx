import type { Metadata } from "next";
import { loadCurrentYear } from "@/features/activities/queries";
import { loadDaysOff, loadSchoolHours } from "@/features/school-hours/queries";
import { SchoolHoursEditor } from "@/features/school-hours/school-hours-editor";
import { requireArea } from "@/lib/auth/session";

export const metadata: Metadata = { title: "School hours" };

export default async function SchoolHoursPage({ params }: PageProps<"/s/[schoolSlug]/admin/school-hours">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const [hours, daysOff, year] = await Promise.all([loadSchoolHours(school.id), loadDaysOff(school.id), loadCurrentYear(school.id)]);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">School hours</h1>
        <p className="text-ink-muted">Every student’s calendar is filled in with these times.</p>
      </div>
      {/* Days off of earlier school years only make the list longer. */}
      <SchoolHoursEditor schoolSlug={schoolSlug} hours={hours} daysOff={daysOff.filter((d) => !year || d.to >= year.startDate)} />
    </div>
  );
}
