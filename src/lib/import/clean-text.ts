// Tidies the texts the AI copied out of the document before anyone sees them.
import { hasBlank } from "./grounding";

// Control characters (except tab and line break) and halves of broken emoji.
const NOT_STORABLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Files sometimes contain characters that the database refuses. */
export function storableText(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(NOT_STORABLE, "");
}

/** The same for every text inside an object. */
export function storable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (_, v) => (typeof v === "string" ? storableText(v) : v)) as T;
}

/** Ends of sentences, but not the full stop in "Ms." or "e.g." */
const SENTENCE_END = /(?<!\b(?:mr|mrs|ms|mx|dr|st|vs|rm|e\.g|i\.e|etc|approx))[.!?][)"'\u201d\u2019]*(?=\s)|\n/gi;

/** Splits a long text after the last whole sentence that fits; the rest comes back second. */
export function cutText(text: string, fits: (part: string) => boolean): [kept: string, rest: string] {
  if (fits(text)) return [text, ""];
  const ends = [...text.matchAll(SENTENCE_END)].map((m) => m.index + m[0].length);
  // Not even one sentence fits: stop after the last word that does.
  const wordEnds = [...text.matchAll(/\S(?=\s)/g)].map((m) => m.index + 1);
  const end = [ends, wordEnds].map((list) => list.filter((e) => fits(text.slice(0, e).trim())).at(-1)).find((e) => e !== undefined) ?? 0;
  return [text.slice(0, end).trim(), text.slice(end).trim()];
}

// The marks redact.ts leaves behind, with the "at" or ":" that led up to them.
const REMOVED = /\s*(?:[(<,:–-]|\bat\b|\bvia\b|\bto\b|\bby\b)?\s*\[(?:student email|personal email|phone number) removed\]\)?/gi;

/**
 * Takes out the marks left by removed emails and phone numbers, and whole lines or sentences that
 * still have a blank nobody filled in ("Dues: [amount]").
 */
export function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      const kept = hasBlank(line)
        ? line.split(/(?<=[.!?])\s+/).filter((sentence) => !hasBlank(sentence)).join(" ")
        : line;
      return kept.replace(REMOVED, "").replace(/[ \t]+/g, " ").replace(/ +([.,;:!?])/g, "$1").trimEnd();
    })
    .filter((line, i, all) => line.trim() !== "" || (i > 0 && all[i - 1]!.trim() !== ""))
    .join("\n")
    .trim();
}

/** "www.example.org/join)." -> "https://www.example.org/join"; null when it isn't a web address. */
export function cleanLink(raw: string): string | null {
  const link = raw.trim().replace(/^[<(]+/, "").replace(/[)>.,;]+$/, "");
  if (!link || link.includes("@") || /\s/.test(link)) return null;
  const full = /^https?:\/\//i.test(link) ? link : `https://${link}`;
  return /^https?:\/\/[^\s/.]+(?:\.[^\s/.]+)+(?:[/?#]\S*)?$/i.test(full) && full.length <= 500 ? full : null;
}
