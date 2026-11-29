// "Can I join now?" and "Can I still join in October?" derived from structured answers.
// Rules are documented in docs/decisions/003-join-status-is-derived.md.
import { formatPlainDate } from "@/lib/dates/zoned";
import type { Answer, JoinType } from "./catalog";
import { eventTypeLabel, type EventStatus, type EventType } from "./schedule";

export type JoinState = "OPEN_NOW" | "ROLLING" | "UPCOMING" | "CLOSED" | "CHECK";

export type JoinDeadline = { type: EventType; title: string; date: string; status: EventStatus };

export type JoinInput = {
  joinType: JoinType | null;
  joinAnyTime: Answer | null;
  joinAfterStart: Answer | null;
  windowStart: string | null;
  windowEnd: string | null;
  /** Tryouts, auditions and application deadlines (local dates). */
  deadlines: JoinDeadline[];
  yearStart: string;
  yearEnd: string;
};

export type JoinStatus = { state: JoinState; label: string; detail: string };

export const JOIN_STATE_LABEL: Record<JoinState, string> = {
  OPEN_NOW: "Open now",
  ROLLING: "Join any time",
  UPCOMING: "Opening soon",
  CLOSED: "Closed for this season",
  CHECK: "Ask the sponsor",
};

const date = (d: string) => formatPlainDate(d, true);

function activeDeadlines(input: JoinInput): JoinDeadline[] {
  return input.deadlines.filter((d) => d.status !== "CANCELLED").sort((a, b) => a.date.localeCompare(b.date));
}

function deadlineName(d: JoinDeadline): string {
  return d.title?.trim() || eventTypeLabel(d.type);
}

/** Can a student join on `today` ("YYYY-MM-DD" in the school's timezone)? */
export function computeJoinStatus(input: JoinInput, today: string): JoinStatus {
  if (today > input.yearEnd) {
    return { state: "CLOSED", label: JOIN_STATE_LABEL.CLOSED, detail: "This school year has ended." };
  }

  if (input.joinAnyTime === "YES") {
    return { state: "ROLLING", label: JOIN_STATE_LABEL.ROLLING, detail: "New members can join at any point in the year." };
  }

  if (input.windowStart || input.windowEnd) {
    if (input.windowStart && today < input.windowStart) {
      return {
        state: "UPCOMING",
        label: `Opens ${date(input.windowStart)}`,
        detail: input.windowEnd ? `Students can join from ${date(input.windowStart)} to ${date(input.windowEnd)}.` : `Students can join starting ${date(input.windowStart)}.`,
      };
    }
    if (input.windowEnd && today > input.windowEnd) {
      return input.joinAfterStart === "YES"
        ? { state: "OPEN_NOW", label: JOIN_STATE_LABEL.OPEN_NOW, detail: `The main sign-up window closed ${date(input.windowEnd)}, but late joiners are welcome.` }
        : { state: "CLOSED", label: JOIN_STATE_LABEL.CLOSED, detail: `The sign-up window closed ${date(input.windowEnd)}.` };
    }
    return {
      state: "OPEN_NOW",
      label: JOIN_STATE_LABEL.OPEN_NOW,
      detail: input.windowEnd ? `Join by ${date(input.windowEnd)}.` : "Sign-ups are open.",
    };
  }

  const deadlines = activeDeadlines(input);
  if (deadlines.length > 0) {
    const next = deadlines.find((d) => d.date >= today);
    if (next) {
      return {
        state: "UPCOMING",
        label: `${deadlineName(next)}: ${formatPlainDate(next.date)}`,
        detail: `${deadlineName(next)} on ${date(next.date)}${next.status === "TENTATIVE" ? " (tentative)" : ""}.`,
      };
    }
    const last = deadlines.at(-1)!;
    return input.joinAfterStart === "YES"
      ? { state: "OPEN_NOW", label: JOIN_STATE_LABEL.OPEN_NOW, detail: `${deadlineName(last)} was ${date(last.date)}, but students can still join.` }
      : { state: "CLOSED", label: JOIN_STATE_LABEL.CLOSED, detail: `${deadlineName(last)} was ${date(last.date)}.` };
  }

  switch (input.joinAfterStart) {
    case "YES":
      return { state: "OPEN_NOW", label: JOIN_STATE_LABEL.OPEN_NOW, detail: "Students can join after the school year starts." };
    case "NO":
      return today >= input.yearStart
        ? { state: "CLOSED", label: JOIN_STATE_LABEL.CLOSED, detail: "New members join at the start of the school year." }
        : { state: "UPCOMING", label: "Opens at the start of the year", detail: `Join when school starts on ${date(input.yearStart)}.` };
    default:
      return { state: "CHECK", label: JOIN_STATE_LABEL.CHECK, detail: "Joining depends on the situation. Contact the sponsor to ask." };
  }
}

export type OctoberAnswer = { answer: "YES" | "NO" | "MAYBE" | "UNKNOWN"; text: string };

/** October 1 and 31 of the academic year, or null if the year has no October. */
export function octoberRange(yearStart: string, yearEnd: string): { start: string; end: string } | null {
  const startYear = Number(yearStart.slice(0, 4));
  for (const y of [startYear, startYear + 1]) {
    const start = `${y}-10-01`;
    const end = `${y}-10-31`;
    if (end >= yearStart && start <= yearEnd) return { start, end };
  }
  return null;
}

/** "Can a student still join in October?" — the question students asked most in the survey. */
export function canJoinInOctober(input: JoinInput): OctoberAnswer | null {
  const october = octoberRange(input.yearStart, input.yearEnd);
  if (!october) return null;

  if (input.joinAnyTime === "YES") return { answer: "YES", text: "Yes. New members can join any time." };

  if (input.windowStart || input.windowEnd) {
    const ws = input.windowStart ?? input.yearStart;
    const we = input.windowEnd ?? input.yearEnd;
    if (ws <= october.end && we >= october.start) return { answer: "YES", text: `Yes. Sign-ups are open ${date(ws)} to ${date(we)}.` };
    if (input.joinAfterStart === "YES") return { answer: "YES", text: "Yes. Late joiners are welcome after the main sign-up window." };
    if (we < october.start) return { answer: "NO", text: `No. Sign-ups close ${date(we)}.` };
    return { answer: "NO", text: `Not in October. Sign-ups open ${date(ws)}.` };
  }

  const deadlines = activeDeadlines(input);
  if (deadlines.length > 0) {
    const inOctober = deadlines.find((d) => d.date >= october.start && d.date <= october.end);
    if (inOctober) return { answer: "YES", text: `Yes. ${deadlineName(inOctober)} is on ${date(inOctober.date)}.` };
    if (input.joinAfterStart === "YES") return { answer: "YES", text: "Yes. Students can still join after tryouts or deadlines." };
    const before = deadlines.filter((d) => d.date < october.start).at(-1);
    if (before) return { answer: "NO", text: `No. ${deadlineName(before)} was ${date(before.date)}.` };
    const after = deadlines.find((d) => d.date > october.end)!;
    return { answer: "NO", text: `Not in October. ${deadlineName(after)} is on ${date(after.date)}.` };
  }

  switch (input.joinAfterStart) {
    case "YES":
      return { answer: "YES", text: "Yes. Students can join after the school year starts." };
    case "NO":
      return { answer: "NO", text: "No. New members join at the start of the school year." };
    case "VARIES":
      return { answer: "MAYBE", text: "Maybe. It depends; ask the sponsor." };
    default:
      return { answer: "UNKNOWN", text: "Not provided. Ask the sponsor." };
  }
}
