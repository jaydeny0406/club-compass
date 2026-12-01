import { ANSWER_OPTIONS, SEASON_OPTIONS, labelFor, type Answer, type Season } from "./catalog";

export const NOT_PROVIDED = "Not provided";

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** "About 4 hrs/week (up to 10 in busy weeks)" style summary. */
export function formatWeeklyHours(typical: number | null, max: number | null): string {
  if (typical === null && max === null) return NOT_PROVIDED;
  if (typical === null) return `Up to ${num(max!)} hrs/week`;
  const base = `About ${num(typical)} ${typical === 1 ? "hr" : "hrs"}/week`;
  return max !== null && max > typical ? `${base} (up to ${num(max)} in busy weeks)` : base;
}

export function formatAnswer(value: Answer | null | undefined): string {
  return labelFor(ANSWER_OPTIONS, value) ?? NOT_PROVIDED;
}

export function formatSeasons(seasons: Season[]): string {
  if (seasons.length === 0) return NOT_PROVIDED;
  if (seasons.includes("YEAR_ROUND")) return "Year-round";
  return SEASON_OPTIONS.filter((o) => seasons.includes(o.value)).map((o) => o.label).join(", ");
}

export function orNotProvided(value: string | null | undefined): string {
  return value && value.trim() !== "" ? value : NOT_PROVIDED;
}

/** "Nov 28, 2026" in the school's timezone. */
export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone }).format(new Date(iso));
}
