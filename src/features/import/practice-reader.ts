// Reads the made-up practice directory with its saved answers instead of the AI service, so the
// whole import can be tried and tested for free. Clubs are found by their heading, and a heading
// may have a word after it ("Kite Club a1b2"), which tests use to keep names unique.
import { emptyReading, type ClubReading, type Outline } from "@/lib/import/reading-schema";
import { PRACTICE_CLUBS, PRACTICE_TITLE, type PracticeClub } from "./practice-directory";
import { PRACTICE_MARKER } from "./practice-marker";
import { NO_USAGE, ReaderProblem, type DirectoryReader } from "./reader";

const withoutLabel = (line: string) => line.replace(/^(?:#+\s*|Club:\s*)/i, "").trim();

function isHeadingOf(line: string, club: PracticeClub): boolean {
  const text = withoutLabel(line);
  return text === club.heading || (text.startsWith(`${club.heading} `) && /^[\w-]{1,20}$/.test(text.slice(club.heading.length + 1)));
}

/** The practice document as plain text. Used by the tests, and by the sample text file. */
export function practiceText(suffix = ""): string {
  const heading = (club: PracticeClub) => (suffix ? `${club.heading} ${suffix}` : club.heading);
  const plainLine = (line: string) => line.replace(/\[([^\]]+)\]\((?:mailto:)?([^)]+)\)/g, "$1 (link: $2)");
  return [
    PRACTICE_TITLE,
    `${PRACTICE_MARKER}. None of these clubs are real.`,
    "Contents",
    ...PRACTICE_CLUBS.filter((c) => c.kind !== "OTHER").map(heading),
    ...PRACTICE_CLUBS.filter((c) => c.kind !== "LISTED_ONLY").flatMap((c) => ["", heading(c), ...c.lines.map(plainLine)]),
  ].join("\n");
}

function practiceOutline(lines: string[]): Outline {
  // A name is in the contents first and above its write-up last.
  const entries = PRACTICE_CLUBS.flatMap((club) => {
    const line = lines.findLastIndex((l) => isHeadingOf(l, club));
    return line < 0 ? [] : [{ name: withoutLabel(lines[line]!), start_line: line + 1, end_line: line + 1, kind: club.kind }];
  }).sort((a, b) => a.start_line - b.start_line);
  const writeUps = entries.filter((e) => e.kind !== "LISTED_ONLY");
  writeUps.forEach((entry, i) => {
    entry.end_line = (writeUps[i + 1]?.start_line ?? lines.length + 1) - 1;
  });
  return { entries, shared_lines: [] };
}

function practiceReading(name: string): ClubReading {
  const club = PRACTICE_CLUBS.find((c) => c.reading && isHeadingOf(name, c));
  if (!club) throw new ReaderProblem("Practice mode has no saved answers for this club.", "club");
  return { ...emptyReading(name), ...club.reading };
}

export const practiceReader: DirectoryReader = {
  outline: async (lines) => ({ outline: practiceOutline(lines), usage: NO_USAGE }),
  readClub: async ({ name }) => ({ reading: practiceReading(name), usage: NO_USAGE }),
};
