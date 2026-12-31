// The calendar in words: times, how often something repeats, and what overlaps.
import { WEEKDAYS, formatTimeRange, formatTime, listWords } from "@/lib/activities/schedule";
import { timeOf } from "@/lib/dates/time-step";
import { formatPlainDate } from "@/lib/dates/zoned";
import type { CalendarDay, CalendarItem, Doubt, OwnEvent } from "./items";
import type { Overlap, OverlapGroup } from "./overlaps";
import { formatDay, weekdayOf } from "./week";

export const formatRange = (start: number, end: number): string => formatTimeRange(timeOf(start), timeOf(end));

/** "5:00–7:00 PM", "All day", or "From 7:00 PM" when nobody said when it ends. */
export function itemTime(item: CalendarItem): string {
  if (item.allDay) return "All day";
  if (item.start === item.end) return formatTime(timeOf(item.start));
  if (item.doubts.includes("NO_END")) return `From ${formatTime(timeOf(item.start))}`;
  return `${item.doubts.includes("APPROXIMATE") ? "About " : ""}${formatRange(item.start, item.end)}`;
}

/** In a narrow place, AM and PM stay with their time: "5:00–" and "7:00 PM". */
export const keepTogether = (text: string): string => text.replace(/ (?=[AP]M)/g, "\u00a0");

/** "No school: MLK Day", or only the name on a weekend. */
export const dayOffText = (day: CalendarDay): string | null => day.off && (weekdayOf(day.date) > 5 ? day.off : `No school: ${day.off}`);

/** One or two words next to a time that isn't certain. */
export function doubtMark(item: CalendarItem): string | null {
  if (item.doubts.includes("WEEK") || item.doubts.includes("LAST_YEAR")) return "maybe";
  return item.doubts.includes("TENTATIVE") ? "not confirmed" : null;
}

export const DOUBT_TEXT: Record<Doubt, string> = {
  LAST_YEAR: "This is last school year’s time. Nobody has checked the club’s page for the new school year yet, so ask the club.",
  WEEK: "Maybe not this week: it meets every other week, and the club’s page doesn’t say which weeks. Check with the club.",
  APPROXIMATE: "These times are approximate.",
  TENTATIVE: "This isn’t confirmed yet.",
  NO_END: "The club’s page doesn’t say when it ends, so the calendar shows one hour.",
};

/** "Every Monday, Wednesday and Friday", with "until May 28, 2027" when it ends. */
export function repeatText(event: Pick<OwnEvent, "weekdays" | "until">): string {
  const days = WEEKDAYS.filter((d) => event.weekdays.includes(d.value)).map((d) => d.long);
  return `Every ${days.length === 7 ? "day" : listWords(days)}${event.until ? ` until ${formatPlainDate(event.until, true)}` : ""}`;
}

/** For one of the two: "Overlaps with Work" and "5:00–5:30 PM". There is no time when one takes all day. */
export function overlapWith(item: CalendarItem, overlap: Overlap): [what: string, time?: string] {
  const other = overlap.a.key === item.key ? overlap.b : overlap.a;
  const what = `${overlap.sure ? "Overlaps" : "Might overlap"} with ${other.title}`;
  return other.allDay || item.allDay ? [what] : [what, formatRange(overlap.start, overlap.end)];
}

/** "Wednesday, Jan 20, 5:00–5:30 PM" and "Robotics Club and Work are at the same time." */
export function overlapSentence(group: OverlapGroup): { when: string; what: string } {
  const allDay = group.items.some((i) => i.allDay);
  // "Dentist and School", even though school starts first.
  const items = [...group.items.filter((i) => i.source.type !== "SCHOOL"), ...group.items.filter((i) => i.source.type === "SCHOOL")];
  return {
    when: `${formatDay(group.day)}${allDay ? "" : `, ${formatRange(group.start, group.end)}`}`,
    what: `${listWords(items.map((i) => i.title))} ${group.sure ? "are" : "might be"} at the same time.`,
  };
}

/** "1 overlap this week", "2 possible overlaps this week", "1 overlap and 2 possible overlaps this week" */
export function overlapHeading(groups: OverlapGroup[]): string {
  const sure = groups.filter((g) => g.sure).length;
  const possible = groups.length - sure;
  const count = (n: number, words: string) => (n > 0 ? [`${n} ${words}${n === 1 ? "" : "s"}`] : []);
  return `${[...count(sure, "overlap"), ...count(possible, "possible overlap")].join(" and ")} this week`;
}

/** The short label in the grid. The time is on its own, because it is left out where there is no room. */
export function overlapLabel(groups: OverlapGroup[]): { text: string; time: string | null; sure: boolean } {
  const sure = groups.some((g) => g.sure);
  if (groups.length > 1) return { text: `${groups.length} ${sure ? "overlaps" : "possible overlaps"}`, time: null, sure };
  const { start, end } = groups[0]!;
  return sure ? { text: "Overlap", time: formatRange(start, end).replace(/ [AP]M/g, ""), sure } : { text: "Might overlap", time: null, sure };
}
