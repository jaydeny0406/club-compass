import type { Metadata } from "next";
import { CalendarView } from "@/features/calendar/calendar-view";
import { loadCalendar } from "@/features/calendar/queries";
import { requireMembership } from "@/lib/auth/session";
import { todayInZone } from "@/lib/dates/zoned";

export const metadata: Metadata = { title: "My Calendar" };

export default async function CalendarPage({ params }: PageProps<"/s/[schoolSlug]/calendar">) {
  const { schoolSlug } = await params;
  const ctx = await requireMembership(schoolSlug);
  const { data, settings } = await loadCalendar(ctx);
  const { timezone } = ctx.school;
  return (
    <CalendarView schoolSlug={schoolSlug} isStudent={ctx.role === "STUDENT"} timeZone={timezone} today={todayInZone(timezone)} data={data} settings={settings} />
  );
}
