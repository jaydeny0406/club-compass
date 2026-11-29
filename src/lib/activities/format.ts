import { ANSWER_OPTIONS, SEASON_OPTIONS, labelFor, type Answer, type Season } from "./catalog";

export const NOT_PROVIDED = "Not provided";

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** "About 4 hrs/week (2-10)" style summary. */
export function formatWeeklyHours(min: number | null, typical: number | null, max: number | null): string {
  if (typical === null && min === null && max === null) return NOT_PROVIDED;
  const range =
    min !== null && max !== null
      ? `${num(min)}–${num(max)} depending on the week`
      : min !== null
        ? `at least ${num(min)}`
        : max !== null
          ? `up to ${num(max)} in busy weeks`
          : null;
  if (typical !== null) {
    const base = `About ${num(typical)} ${typical === 1 ? "hr" : "hrs"}/week`;
    return range ? `${base} (${range})` : base;
  }
  return min !== null && max !== null ? `${num(min)}–${num(max)} hrs/week` : min !== null ? `At least ${num(min)} hrs/week` : `Up to ${num(max!)} hrs/week`;
}

export function formatAnswer(value: Answer | null | undefined): string {
  return labelFor(ANSWER_OPTIONS, value) ?? NOT_PROVIDED;
}

export function formatSeasons(seasons: Season[]): string {
  if (seasons.length === 0) return NOT_PROVIDED;
  if (seasons.includes("YEAR_ROUND")) return "Year-round";
  return SEASON_OPTIONS.filter((o) => seasons.includes(o.value)).map((o) => o.label).join(", ");
}

export function formatGrades(grades: number[]): string {
  if (grades.length === 0) return "All grades";
  const sorted = [...grades].sort((a, b) => a - b);
  const contiguous = sorted.every((g, i) => i === 0 || g === sorted[i - 1]! + 1);
  if (contiguous && sorted.length > 1) return `Grades ${sorted[0]}–${sorted.at(-1)}`;
  return sorted.length === 1 ? `Grade ${sorted[0]}` : `Grades ${sorted.join(", ")}`;
}

export function formatFee(hasFees: Answer | null, amount: number | null): string {
  if (hasFees === null) return NOT_PROVIDED;
  if (hasFees === "NO") return "No fees";
  if (hasFees === "VARIES") return amount !== null ? `Varies (around $${amount.toFixed(amount % 1 ? 2 : 0)})` : "Varies";
  if (hasFees === "YES") return amount !== null ? `$${amount.toFixed(amount % 1 ? 2 : 0)}` : "Yes (amount not provided)";
  return "Not applicable";
}

export function orNotProvided(value: string | null | undefined): string {
  return value && value.trim() !== "" ? value : NOT_PROVIDED;
}

/** "Nov 28, 2026" in the school's timezone. */
export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone }).format(new Date(iso));
}
