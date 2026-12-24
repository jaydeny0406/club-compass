// What the import needs from whoever reads the document: the AI service, or the saved answers of
// the made-up practice directory. Everything after this (checks, drafts, screens) is the same.
import type { ClubReading, Outline } from "@/lib/import/reading-schema";

/** AI tokens used, kept with the import to show about what it cost. */
export type Usage = { input: number; cacheWrite: number; cacheRead: number; output: number };

export type DirectoryReader = {
  /** Finds which lines of the document belong to which club. */
  outline(lines: string[]): Promise<{ outline: Outline; usage: Usage }>;
  /** Reads the lines about one club. */
  readClub(club: { name: string; text: string }): Promise<{ reading: ClubReading; usage: Usage }>;
};

/**
 * A problem worded for the administrator. "club": only this one couldn't be read. "service": the
 * AI service can't be used until someone does something, so the import pauses. "busy": it can't
 * answer right now, so the import waits a moment. Nothing is marked as failed for the last two.
 */
export class ReaderProblem extends Error {
  constructor(
    message: string,
    readonly scope: "club" | "service" | "busy",
  ) {
    super(message);
    this.name = "ReaderProblem";
  }
}

export const NO_USAGE: Usage = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };

export function addUsage(a: Usage, b: Usage): Usage {
  return { input: a.input + b.input, cacheWrite: a.cacheWrite + b.cacheWrite, cacheRead: a.cacheRead + b.cacheRead, output: a.output + b.output };
}

/** Reads what is stored with an import; anything unexpected counts as nothing. */
export function toUsage(value: unknown): Usage {
  const stored = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const number = (key: string) => (typeof stored[key] === "number" && Number.isFinite(stored[key]) ? (stored[key] as number) : 0);
  return { input: number("input"), cacheWrite: number("cacheWrite"), cacheRead: number("cacheRead"), output: number("output") };
}

/** US dollars per million tokens for the model in ai-reader.ts (December 2026). */
const PRICE = { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 };

/** About what the AI account was charged, in dollars. */
export function approximateCost(usage: Usage): number {
  return (usage.input * PRICE.input + usage.cacheWrite * PRICE.cacheWrite + usage.cacheRead * PRICE.cacheRead + usage.output * PRICE.output) / 1_000_000;
}
