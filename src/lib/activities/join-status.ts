// "Can I join now?" and "Can I still join in October?" derived from structured answers.
// Rules are documented in docs/decisions/003-join-status-is-derived.md (updated by decision 010:
// staff answer "Can new students join at any time?", and may give a sign-up deadline and
// tryout/audition/application dates).
import { formatPlainDate } from "@/lib/dates/zoned";
import type { Answer, JoinType } from "./catalog";
import { eventTypeLabel, type EventStatus, type EventType } from "./schedule";

export type JoinState = "OPEN_NOW" | "ROLLING" | "UPCOMING" | "CLOSED" | "CHECK";

export type JoinDeadline = { type: EventType; title: string; date: string; status: EventStatus };

export type JoinInput = {
  joinType: JoinType | null;
  joinAnyTime: Answer | null;
  /** Last day to sign up (local date), if staff gave one. */
  signupDeadline: string | null;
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

  const varies = input.joinAnyTime === "VARIES";

  if (input.signupDeadline) {
    if (today <= input.signupDeadline) {
      return { state: "OPEN_NOW", label: JOIN_STATE_LABEL.OPEN_NOW, detail: `Sign up by ${date(input.signupDeadline)}.` };
    }
    return varies
      ? { state: "CHECK", label: JOIN_STATE_LABEL.CHECK, detail: `The sign-up deadline was ${date(input.signupDeadline)}. Ask the sponsor about joining late.` }
      : { state: "CLOSED", label: JOIN_STATE_LABEL.CLOSED, detail: `The sign-up deadline was ${date(input.signupDeadline)}.` };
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
    return varies
      ? { state: "CHECK", label: JOIN_STATE_LABEL.CHECK, detail: `${deadlineName(last)} was ${date(last.date)}. Ask the sponsor about joining late.` }
      : { state: "CLOSED", label: JOIN_STATE_LABEL.CLOSED, detail: `${deadlineName(last)} was ${date(last.date)}.` };
  }

  switch (input.joinAnyTime) {
    case "NO":
      return { state: "CHECK", label: JOIN_STATE_LABEL.CHECK, detail: "New members join only at certain times. Contact the sponsor to ask when." };
    case "VARIES":
      return { state: "CHECK", label: JOIN_STATE_LABEL.CHECK, detail: "Joining depends on the situation. Contact the sponsor to ask." };
    default:
      return { state: "CHECK", label: JOIN_STATE_LABEL.CHECK, detail: "The club hasn't said when new members can join. Contact the sponsor to ask." };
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
  const varies = input.joinAnyTime === "VARIES";

  if (input.signupDeadline) {
    if (input.signupDeadline >= october.start) return { answer: "YES", text: `Yes. Sign up by ${date(input.signupDeadline)}.` };
    return varies
      ? { answer: "MAYBE", text: `Maybe. The sign-up deadline is ${date(input.signupDeadline)}; ask the sponsor about joining late.` }
      : { answer: "NO", text: `No. The sign-up deadline is ${date(input.signupDeadline)}.` };
  }

  const deadlines = activeDeadlines(input);
  if (deadlines.length > 0) {
    const inOctober = deadlines.find((d) => d.date >= october.start && d.date <= october.end);
    if (inOctober) return { answer: "YES", text: `Yes. ${deadlineName(inOctober)} is on ${date(inOctober.date)}.` };
    if (varies) return { answer: "MAYBE", text: "Maybe. It depends; ask the sponsor." };
    const before = deadlines.filter((d) => d.date < october.start).at(-1);
    if (before) return { answer: "NO", text: `No. ${deadlineName(before)} was ${date(before.date)}.` };
    const after = deadlines.find((d) => d.date > october.end)!;
    return { answer: "NO", text: `Not in October. ${deadlineName(after)} is on ${date(after.date)}.` };
  }

  switch (input.joinAnyTime) {
    case "NO":
      return { answer: "MAYBE", text: "Maybe. New members join only at certain times; ask the sponsor when." };
    case "VARIES":
      return { answer: "MAYBE", text: "Maybe. It depends; ask the sponsor." };
    default:
      return { answer: "UNKNOWN", text: "Not provided. Ask the sponsor." };
  }
}
