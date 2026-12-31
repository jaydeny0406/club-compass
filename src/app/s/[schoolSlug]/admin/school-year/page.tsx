import type { Metadata } from "next";
import { listSchoolActivities, loadCurrentYear } from "@/features/activities/queries";
import { loadSchoolSettings } from "@/features/admin/queries";
import { SchoolYearEditor, SettingsForm } from "@/features/admin/school-year-editor";
import { ToolHeader } from "@/features/admin/tool-header";
import { requireArea } from "@/lib/auth/session";
import { todayInZone } from "@/lib/dates/zoned";

export const metadata: Metadata = { title: "School year" };

export default async function SchoolYearPage({ params }: PageProps<"/s/[schoolSlug]/admin/school-year">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const [year, clubs, settings] = await Promise.all([loadCurrentYear(school.id), listSchoolActivities(school.id), loadSchoolSettings(school.id)]);
  const isOver = year !== null && todayInZone(school.timezone) > year.endDate;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <ToolHeader schoolSlug={schoolSlug} title="School year" />
      <SchoolYearEditor schoolSlug={schoolSlug} year={year} isOver={isOver} clubs={clubs.length} />
      <SettingsForm schoolSlug={schoolSlug} settings={settings} />
    </div>
  );
}
