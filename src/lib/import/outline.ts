// Turns the AI's outline of the document into a list of clubs to read, each with its own lines.
// Everything that isn't a club is listed with a reason, so nothing disappears silently.
import { normalizeText } from "@/lib/activities/directory";
import { cleanClubName } from "./match";
import type { Outline } from "./reading-schema";
import { isSchoolSport } from "./sports";
import type { LeftOut } from "./types";

/** First and last line, both included, counting from 1. */
export type LineRange = [first: number, last: number];
export type PlannedClub = { name: string; ranges: LineRange[] };

const NAME_MAX = 200;
/** Lines between two entries that nobody claimed: a few belong to the entry before them. */
const SMALL_GAP = 12;
/** Unclaimed text shorter than this is headers and page numbers. */
const WORTH_MENTIONING = 200;

const isMarker = (line: string) => /^(?:===.*===|---.*---)$/.test(line.trim());

/** "12| Meets Tuesdays at 3:15" for every line, so the AI can point at lines. */
export function numberLines(lines: string[]): string {
  return lines.map((line, i) => `${i + 1}| ${line}`).join("\n");
}

export function textOfRanges(lines: string[], ranges: LineRange[]): string {
  return ranges.map(([first, last]) => lines.slice(first - 1, last).join("\n")).join("\n");
}

export function planClubs(outline: Outline, lines: string[]): { clubs: PlannedClub[]; leftOut: LeftOut[] } {
  const total = lines.length;
  const entries = outline.entries
    .filter((e) => cleanClubName(e.name).length > 0 && e.start_line >= 1 && e.start_line <= total)
    .map((e) => ({ ...e, name: cleanClubName(e.name).slice(0, NAME_MAX), end_line: Math.min(Math.max(e.end_line, e.start_line), total) }))
    .sort((a, b) => a.start_line - b.start_line || a.end_line - b.end_line);

  const leftOut: LeftOut[] = [];
  const leave = (name: string, reason: LeftOut["reason"]) => {
    if (!leftOut.some((l) => l.reason === reason && normalizeText(l.name) === normalizeText(name))) leftOut.push({ name, reason });
  };

  let covered = 0;
  entries.forEach((entry, i) => {
    const next = entries[i + 1];
    // Two entries never share a line; the next one's heading wins.
    if (next && next.start_line > entry.start_line && entry.end_line >= next.start_line) entry.end_line = next.start_line - 1;
    const gap = lines.slice(covered, entry.start_line - 1);
    const previous = entries[i - 1];
    if (gap.length > 0 && previous && gap.length <= SMALL_GAP) previous.end_line = Math.max(previous.end_line, entry.start_line - 1);
    else mentionGap(gap, leave);
    covered = Math.max(covered, entry.end_line);
  });
  const tail = lines.slice(covered);
  const last = entries.at(-1);
  if (last && tail.length > 0 && tail.length <= SMALL_GAP) last.end_line = total;
  else mentionGap(tail, leave);

  const clubs: PlannedClub[] = [];
  const sameName = (name: string) => clubs.find((c) => normalizeText(c.name) === normalizeText(name));
  for (const entry of entries) {
    if (entry.kind === "SPORT" || (entry.kind !== "OTHER" && isSchoolSport(entry.name))) {
      leave(entry.name, "SPORT");
    } else if (entry.kind === "CLUB" && hasInformation(entry, lines)) {
      const known = sameName(entry.name);
      if (known) known.ranges.push([entry.start_line, entry.end_line]);
      else clubs.push({ name: entry.name, ranges: [[entry.start_line, entry.end_line]] });
    }
  }
  // Names that never got a page: only listed, or not a club at all.
  for (const entry of entries) {
    if (sameName(entry.name) || leftOut.some((l) => l.reason === "SPORT" && normalizeText(l.name) === normalizeText(entry.name))) continue;
    leave(entry.name, entry.kind === "OTHER" ? "OTHER" : "LISTED_ONLY");
  }

  // "All clubs meet at 3:15 unless noted" is read together with every club.
  const shared = [...new Set(outline.shared_lines)].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b).slice(0, 20);
  for (const club of clubs) {
    const extra = shared.filter((n) => !club.ranges.some(([first, end]) => n >= first && n <= end)).map((n): LineRange => [n, n]);
    club.ranges = [...extra, ...club.ranges];
  }
  return { clubs, leftOut };
}

function mentionGap(gap: string[], leave: (name: string, reason: LeftOut["reason"]) => void) {
  const text = gap.filter((line) => line.trim() && !isMarker(line)).join(" ").trim();
  if (text.length >= WORTH_MENTIONING) leave(`${text.slice(0, 80).replace(/\s+\S*$/, "")}…`, "NOT_READ");
}

/** More than just the name: a line in a contents page isn't a write-up. */
function hasInformation(entry: { name: string; start_line: number; end_line: number }, lines: string[]): boolean {
  const text = lines
    .slice(entry.start_line - 1, entry.end_line)
    .filter((line) => !isMarker(line))
    .join(" ");
  const extra = normalizeText(text).replace(normalizeText(entry.name), "").replace(/[\d\s.]+/g, " ").trim();
  return extra.length >= 12;
}
