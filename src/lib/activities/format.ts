import { ANSWER_OPTIONS, SEASON_OPTIONS, labelFor, type Answer, type Season } from "./catalog";

export const NOT_PROVIDED = "Not provided";

export function formatAnswer(value: Answer | null | undefined): string {
  return labelFor(ANSWER_OPTIONS, value) ?? NOT_PROVIDED;
}

export function formatSeasons(seasons: Season[]): string {
  if (seasons.length === 0) return NOT_PROVIDED;
  if (seasons.includes("YEAR_ROUND")) return "Year-round";
  return SEASON_OPTIONS.filter((o) => seasons.includes(o.value)).map((o) => o.label).join(", ");
}

/** "Nov 28, 2026" in the school's timezone. */
export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone }).format(new Date(iso));
}
