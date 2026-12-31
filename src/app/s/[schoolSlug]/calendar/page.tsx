import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarView } from "@/features/calendar/calendar-view";
import { loadCalendar } from "@/features/calendar/queries";
import { requireArea } from "@/lib/auth/session";
import { todayInZone } from "@/lib/dates/zoned";

export const metadata: Metadata = { title: "My Calendar" };

export default async function CalendarPage({ params }: PageProps<"/s/[schoolSlug]/calendar">) {
  const { schoolSlug } = await params;
  const ctx = await requireArea(schoolSlug, "student");
  // Teachers and administrators can open the other student pages, but a calendar is private.
  if (ctx.role !== "STUDENT") redirect(`/s/${schoolSlug}/denied?area=calendar`);
  const { data, settings } = await loadCalendar(ctx);
  const { timezone } = ctx.school;
  return <CalendarView schoolSlug={schoolSlug} timeZone={timezone} today={todayInZone(timezone)} data={data} settings={settings} />;
}
