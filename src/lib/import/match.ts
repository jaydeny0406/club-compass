// Finds out whether a club in the document is already on the site, so an import adds to that page
// instead of making a second one.
import { normalizeText } from "@/lib/activities/directory";

export type NameMatch = "same" | "similar" | null;

// Words that don't tell two clubs apart.
const FILLER = new Set(["club", "clubs", "team", "the", "a", "of", "and", "at", "for", "group", "organization", "program", "nnhs", "hs"]);

/** "Kite Club 2026-27" -> "Kite Club". Keeps everything else as written. */
export function cleanClubName(name: string): string {
  const cleaned = name
    .replace(/^#+\s*/, "")
    .replace(/[(\s,:\u2013-]*\b20\d\d\s*[-\u2013/]\s*(?:20)?\d\d\b\)?/g, "")
    .replace(/\s+/g, " ")
    .replace(/[\s:|,\u2013-]+$/, "")
    .trim();
  // "KITE CLUB" -> "Kite Club", but "DECA" and "NHS" stay.
  if (cleaned.length > 5 && cleaned === cleaned.toUpperCase() && /\s/.test(cleaned)) {
    return cleaned.toLowerCase().replace(/(^|[\s(/&-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
  }
  return cleaned;
}

const words = (name: string) => normalizeText(name.replace(/&/g, " and ")).split(" ").filter(Boolean);
const telling = (name: string) => words(name).filter((w) => !FILLER.has(w));

/** The name, plus what is in brackets: "Future Business Leaders (FBLA)" -> both parts. */
function variants(name: string): string[] {
  const inBrackets = [...name.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]!);
  return [name.replace(/\([^)]*\)/g, " "), ...inBrackets].map((v) => v.trim()).filter(Boolean);
}

const initials = (name: string) =>
  words(name)
    .filter((w) => !["of", "the", "and", "for", "a", "in"].includes(w))
    .map((w) => w[0])
    .join("");

export function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length]!;
}

/**
 * "same": only small words differ ("Science Olympiad Team"). "similar": worth asking about
 * ("Math Club" and "Math Team", one letter off, or an abbreviation).
 */
export function compareNames(a: string, b: string): NameMatch {
  const first = variants(cleanClubName(a));
  const second = variants(cleanClubName(b));
  const plain = (v: string) => words(v).join(" ");
  // "Club" and "Team" can be two different groups, so dropping one is only safe on one side.
  const withoutEnding = (v: string) => plain(v).replace(/ (?:club|team)$/, "");

  for (const x of first) {
    for (const y of second) {
      if (plain(x) === plain(y) || withoutEnding(x) === plain(y) || plain(x) === withoutEnding(y)) return "same";
    }
  }
  for (const x of first) {
    for (const y of second) {
      const left = telling(x);
      const right = telling(y);
      if (left.length === 0 || right.length === 0) continue;
      if ([...left].sort().join() === [...right].sort().join()) return "similar";
      const [short, long] = [left.join(" "), right.join(" ")].sort((p, q) => p.length - q.length) as [string, string];
      if (short.length >= 6 && editDistance(short, long) <= (short.length >= 12 ? 2 : 1)) return "similar";
      if (short.split(" ").length >= 2 && ` ${long} `.includes(` ${short} `)) return "similar";
      const abbreviation = (full: string, other: string) => words(full).length >= 3 && initials(full) === other.toLowerCase().replace(/[^a-z]/g, "");
      if (abbreviation(x, y) || abbreviation(y, x)) return "similar";
    }
  }
  return null;
}

/** The best match on the site: an exact one if there is one. */
export function findExisting<T extends { name: string }>(name: string, activities: T[]): { activity: T; match: "same" | "similar" } | null {
  let similar: T | null = null;
  for (const activity of activities) {
    const match = compareNames(name, activity.name);
    if (match === "same") return { activity, match };
    if (match === "similar") similar ??= activity;
  }
  return similar ? { activity: similar, match: "similar" } : null;
}
