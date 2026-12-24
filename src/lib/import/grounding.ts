// Checks what the AI read against the document's own text. Nothing is trusted just because the AI
// said it: emails, links, times, days, names and amounts must really be there.
import { splitTime } from "@/lib/dates/time-step";

/** Lowercase, straight quotes, plain dashes, single spaces. */
export function plain(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201b\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

const squash = (text: string) => plain(text).replace(/\s+/g, "");
const COMMON = new Set(
  "a about all also an and any are as at be been but by can do does each every for from get has have how if in into is it its join like more most new no not of on or other our out over so some such than that the their them they this through to up us we what when where which who will with you your students student school club members activities".split(" "),
);
const tokens = (text: string) => plain(text).match(/[\p{L}\p{N}$]+/gu) ?? [];

export type Source = {
  /** The text appears word for word (spacing, case and quote marks aside). */
  has: (fragment: string) => boolean;
  /** "15:15" appears as 3:15, 3.15 or 315pm; "15:00" also as "3 pm" or "3-4". */
  hasTime: (time: string) => boolean;
  /** How much of a text's wording is in the document, from 0 to 1. */
  overlap: (text: string) => number;
  /** Every word is in the document, in any order: "Julie Moore" for "Moore, Julie". */
  hasWords: (text: string) => boolean;
  /** Numbers, amounts, emails and links in a text that the document doesn't have. */
  unsupported: (text: string) => string[];
  text: string;
};

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const NUMBER = /\d+(?:[.,:/]\d+)*/g;

/** Every number in a text, plus its parts: "3:00" also counts as "3", "$1,200" as "1200". */
function numbersIn(text: string): Set<string> {
  const found = new Set<string>();
  for (const [number] of plain(text).matchAll(NUMBER)) {
    found.add(number.replace(/,/g, ""));
    for (const part of number.split(/[.,:/]/)) {
      found.add(part);
      found.add(String(Number(part)));
    }
  }
  return found;
}

export function makeSource(text: string): Source {
  const whole = plain(text);
  const solid = squash(text);
  const wordSet = new Set(tokens(text));
  // Line breaks can split a word: "sus-\ntainable". Joining them avoids false alarms.
  for (const joined of plain(text.replace(/-\n\s*/g, "")).match(/[\p{L}\p{N}$]+/gu) ?? []) wordSet.add(joined);
  const numbers = numbersIn(text);

  return {
    text: whole,
    has: (fragment) => {
      const wanted = squash(fragment);
      return wanted !== "" && solid.includes(wanted);
    },
    hasTime: (time) => {
      const { hour, minute } = splitTime(time);
      if (minute === "00") {
        if (hour === "12" && /\b(?:noon|midnight)\b/.test(whole)) return true;
        return new RegExp(
          `(?<![\\d:.])${hour}(?::00)?\\s*(?:am|pm|a\\.m|p\\.m|a\\b|p\\b|o'?clock|-|to\\b|until\\b|till\\b)|(?:\\bat|\\bfrom|\\bto|\\buntil|\\btill|\\bby|\\baround|-)\\s*${hour}(?::00)?(?![\\d:.]\\d|\\d)`,
        ).test(whole);
      }
      return new RegExp(`(?<!\\d)${hour}(?:[:.]${minute}|${minute}\\s*(?:am|pm|a\\.m|p\\.m))(?!\\d)`).test(whole);
    },
    overlap: (fragment) => {
      const wanted = [...new Set(tokens(fragment))].filter((w) => w.length > 2 && !COMMON.has(w));
      if (wanted.length === 0) return 1;
      // "builds" counts when the document says "build", and the other way round.
      const known = (w: string) => wordSet.has(w) || [...wordSet].some((s) => s.length > 3 && w.length > 3 && (s.startsWith(w.slice(0, -1)) || w.startsWith(s.slice(0, -1))));
      return wanted.filter(known).length / wanted.length;
    },
    hasWords: (fragment) => {
      const wanted = tokens(fragment);
      return wanted.length > 0 && wanted.every((w) => wordSet.has(w));
    },
    unsupported: (fragment) => {
      const contacts = fragment.match(/[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}|https?:\/\/[^\s<>)]+/gi) ?? [];
      const missing = contacts.map((c) => c.replace(/[.,;:]+$/, "")).filter((c) => !solid.includes(squash(c)));
      const rest = contacts.reduce((left, c) => left.replace(c, " "), fragment);
      for (const [number] of plain(rest).matchAll(NUMBER)) {
        const value = number.replace(/,/g, "").replace(/:00$/, "");
        const spelled = NUMBER_WORDS[Number(value)];
        if (!numbers.has(value) && !(spelled && wordSet.has(spelled))) missing.push(number);
      }
      return [...new Set(missing)];
    },
  };
}

const DAY_PATTERNS: Record<number, RegExp> = {
  1: /\bmon(?:days?)?\b/,
  2: /\btue?s?(?:days?)?\b/,
  3: /\bweds?(?:nesdays?)?\b/,
  4: /\bth(?:u|ur|urs)?(?:days?)?\b/,
  5: /\bfri(?:days?)?\b/,
  6: /\bsat(?:urdays?)?\b/,
  7: /\bsun(?:days?)?\b/,
};

/** Whether the document mentions a weekday (1 = Monday), including "M/W/F" and "every day". */
export function mentionsDay(text: string, day: number): boolean {
  const whole = plain(text);
  if (DAY_PATTERNS[day]!.test(whole)) return true;
  if (/\b(?:daily|every ?day|each day)\b/.test(whole)) return true;
  if (day <= 5 && /\b(?:every school day|weekdays?|school days|mon(?:day)?\s*(?:-|to|through|thru)\s*fri(?:day)?)\b/.test(whole)) return true;
  const letters = { 1: "m", 2: "t", 3: "w", 5: "f" }[day];
  if (letters && new RegExp(`\\b(?:[mtwf]|th|r)(?:\\s*[/&,]\\s*(?:[mtwf]|th|r))*\\s*[/&,]\\s*${letters}\\b|\\b${letters}\\s*[/&,]\\s*(?:[mtwf]|th|r)\\b`).test(whole)) return true;
  return day !== 4 && Boolean(letters) && /\b(?:mwf|mw|wf|mf)\b/.exec(whole)?.[0].includes(letters!) === true;
}

export type TimeDoubt = "MIXED" | "SHOULD_BE_MORNING" | "SHOULD_BE_LATER" | null;

/**
 * Whether a start time fits the words around it. MIXED: the words disagree with themselves
 * ("before school, 6:50 - 7:30 PM").
 */
export function doubtAboutTime(words: string, start: string): TimeDoubt {
  const whole = plain(words);
  const morning = /\b(?:before school|mornings?)\b/.test(whole);
  const later = /\b(?:after ?school|afternoons?|evenings?|nights?|lunch)\b/.test(whole);
  const am = /(?:\d|\b)\s*a\.?m\b/.test(whole);
  const pm = /(?:\d|\b)\s*p\.?m\b/.test(whole);
  if ((morning && !later && pm && !am) || (later && !morning && am && !pm)) return "MIXED";
  const early = morning || am;
  const late = later || pm;
  if (early && !late && start >= "12:00") return "SHOULD_BE_MORNING";
  if (late && !early && start < "12:00") return "SHOULD_BE_LATER";
  return null;
}

const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** Whether the document has this date: "February 14", "14 Feb", "2/14", or the end of "Feb 12-14". */
export function mentionsDate(text: string, month: number, day: number): boolean {
  const whole = plain(text);
  const name = MONTH_NAMES[month - 1];
  if (!name) return false;
  const words = `(?:${name}|${name.slice(0, 3)}|${name.slice(0, 4)})\\.?`;
  const dayWord = `0?${day}(?:st|nd|rd|th)?(?!\\d)`;
  // Between the month and the day there may be other days: "Feb 12, 13 & 14", "Feb 12-14".
  const others = `(?:\\d{1,2}(?:st|nd|rd|th)?\\s*(?:-|,|&|and|to|through)\\s*)*`;
  return new RegExp(`\\b${words}\\s*${others}${dayWord}|(?<!\\d)${dayWord}\\s*(?:of\\s*)?${words}\\b|(?<![\\d/])0?${month}/0?${day}(?!\\d)`).test(whole);
}

// Blanks a template leaves behind: "[Yes/No]", "[Date]", "[Insert room]". Not "[eznf4qgm]" codes.
const BLANK = /\[\s*(?:yes\s*\/\s*no|insert\b[^\]]*|date|day|time|name|names|room|location|email|link|month|number|amount|tbd|x+|_+|your [^\]]*|club [^\]]*|sponsor[^\]]*)\s*\]/gi;

export const hasBlank = (text: string) => new RegExp(BLANK.source, "i").test(text);

/** Template blanks nobody filled in, with the line they are on. */
export function leftoverBlanks(text: string): { blank: string; line: string }[] {
  return text.split("\n").flatMap((line) => [...line.matchAll(BLANK)].map((m) => ({ blank: m[0], line: line.trim() })));
}
