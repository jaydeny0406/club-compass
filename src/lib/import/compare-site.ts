// What a document would change on a club that is already on the site, so the admin can decide.
// The database makes the actual change: private.apply_import_answers() in the directory_import
// migration. The groups below are the same ones (a test compares them).
import { ALL_FIELDS, STEPS } from "@/lib/activities/questionnaire";
import { formatPerson, parsePeople } from "@/lib/activities/people";
import type { ActivityRecord } from "@/lib/activities/records";
import { summarizeMeetings, type Meeting } from "@/lib/activities/schedule";
import { formatPlainDate } from "@/lib/dates/zoned";
import { INACTIVE_NOTICE, MORE_TEACHERS_NOTICE, NO_EDITOR_NOTICE, SIMILAR_NOTICE, type ImportAnswers, type ImportNotice } from "./types";

/** Questions that only make sense together are added or replaced together. */
export const ANSWER_GROUPS: { label: string; fields: string[] }[] = [
  { label: "Summary", fields: ["summary"] },
  { label: "Individual or team", fields: ["team_format"] },
  { label: "A typical meeting", fields: ["typical_session"] },
  { label: "What we do", fields: ["what_we_do"] },
  { label: "Style", fields: ["natures"] },
  { label: "How to join", fields: ["join_type", "join_type_other"] },
  { label: "When to join", fields: ["join_any_time", "join_window_end", "join_window_note"] },
  { label: "Experience", fields: ["experience_level", "experience_notes"] },
  { label: "Member limit", fields: ["max_participants"] },
  { label: "Number of members", fields: ["approx_participants"] },
  { label: "Sign-up link", fields: ["signup_url"] },
  { label: "Hours per week", fields: ["weekly_hours_typical", "weekly_hours_max"] },
  { label: "Weekends", fields: ["weekend_commitment"] },
  { label: "Events per year", fields: ["major_events_per_year"] },
  { label: "Seasons", fields: ["seasons"] },
  { label: "Teachers listed on the page", fields: ["sponsors"] },
  { label: "Student leaders", fields: ["student_leaders"] },
  { label: "Email for questions", fields: ["contact_email"] },
  { label: "Website", fields: ["website_url"] },
  { label: "Social media", fields: ["social_links"] },
  { label: "Next meeting", fields: ["next_meeting_info"] },
  { label: "Stay in touch", fields: ["stay_in_touch"] },
  { label: "Service hours", fields: ["service_hours", "service_hours_notes"] },
  { label: "Travel", fields: ["travel", "travel_notes"] },
  { label: "Dues and fees", fields: ["dues", "dues_notes"] },
];

/** The AI chose it, not the document, so it never replaces a teacher's answer. */
const AI_CHOICE = "Individual or team";
const SCHEDULE = "Meeting schedule";
const EVENTS = "Events and deadlines";
const SHOWN_MAX = 180;

export type SiteComparison = {
  /** Answers the page doesn't have yet. */
  adds: string[];
  /** The page and the document both have an answer, and they aren't the same. */
  differs: { label: string; site: string; document: string }[];
};

type Values = Record<string, unknown>;

const isBlank = (value: unknown) => value === null || value === undefined || value === "" || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && value.length === 0);

function show(name: string, value: unknown): string {
  if (isBlank(value)) return "";
  const field = ALL_FIELDS.find((f) => f.name === name);
  if (field?.kind === "people") return parsePeople(value).map(formatPerson).join(", ");
  if (field?.kind === "date" && typeof value === "string") return formatPlainDate(value, true);
  const label = (v: unknown) => field?.options?.find((o) => o.value === v)?.label ?? String(v);
  return Array.isArray(value) ? value.map(label).join(", ") : label(value);
}

const shorten = (text: string) => {
  const tidy = text.replace(/\s+/g, " ").trim();
  return tidy.length > SHOWN_MAX ? `${tidy.slice(0, SHOWN_MAX).replace(/\s+\S*$/, "")}…` : tidy;
};

const showGroup = (fields: string[], values: Values) => shorten(fields.map((f) => show(f, values[f])).filter(Boolean).join(" · "));

/** Order, spacing and capitals don't make an answer different. People are compared by name. */
function normal(value: unknown): string {
  if (Array.isArray(value)) return value.map((v) => normal(v && typeof v === "object" && "name" in v ? v.name : v)).sort().join("|");
  return String(value).replace(/\s+/g, " ").trim().toLowerCase();
}

type AnyMeeting = Pick<Meeting, "recurrence_type" | "weekdays" | "month_weeks" | "start_time" | "end_time">;
const showSchedule = (meetings: AnyMeeting[], notes: unknown) =>
  summarizeMeetings(meetings.map((m, sort_order) => ({ ...m, sort_order })), 4) ?? (typeof notes === "string" ? notes.trim() : "");

export function compareWithSite(record: Pick<ActivityRecord, "profile" | "meetings" | "events">, answers: ImportAnswers): SiteComparison {
  const site = record.profile as unknown as Values;
  const document = answers.profile as Values;
  const result: SiteComparison = { adds: [], differs: [] };

  for (const { label, fields } of ANSWER_GROUPS) {
    const given = fields.filter((f) => !isBlank(document[f]));
    if (given.length === 0) continue;
    if (fields.every((f) => isBlank(site[f]))) result.adds.push(label);
    else if (label !== AI_CHOICE && given.some((f) => isBlank(site[f]) || normal(site[f]) !== normal(document[f]))) {
      result.differs.push({ label, site: showGroup(fields, site), document: showGroup(fields, document) });
    }
  }

  const siteSchedule = showSchedule(record.meetings, site.schedule_notes);
  const documentSchedule = showSchedule(answers.meetings, document.schedule_notes);
  if (documentSchedule && !siteSchedule) result.adds.unshift(SCHEDULE);
  else if (documentSchedule && normal(siteSchedule) !== normal(documentSchedule)) {
    result.differs.unshift({ label: SCHEDULE, site: shorten(siteSchedule), document: shorten(documentSchedule) });
  }

  const known = new Set(record.events.map((e) => `${normal(e.title)} ${Date.parse(e.starts_at)}`));
  const newEvents = answers.events.filter((e) => !known.has(`${normal(e.title)} ${Date.parse(e.starts_at)}`));
  const titles = (events: { title: string }[]) => shorten(events.map((e) => e.title).join(", "));
  if (newEvents.length > 0 && record.events.length === 0) result.adds.push(EVENTS);
  else if (newEvents.length > 0) result.differs.push({ label: EVENTS, site: titles(record.events), document: titles(answers.events) });

  return result;
}

const stepOf = (label: string): number | undefined => {
  if (label === SCHEDULE) return 3;
  if (label === EVENTS) return 4;
  const field = ANSWER_GROUPS.find((g) => g.label === label)?.fields[0];
  return STEPS.find((s) => s.fields.some((f) => f.name === field))?.number;
};

const ABOUT_THE_PAGE = [NO_EDITOR_NOTICE, SIMILAR_NOTICE, INACTIVE_NOTICE, MORE_TEACHERS_NOTICE];

/** Leaves out notes about answers that won't be used, because the page already has its own. */
export function relevantNotices(notices: ImportNotice[], comparison: SiteComparison, replace: boolean): ImportNotice[] {
  const changes = [...comparison.adds, ...(replace ? comparison.differs.map((d) => d.label) : [])];
  const steps = new Set(changes.map(stepOf));
  return notices.filter((n) => steps.has(n.step) || ABOUT_THE_PAGE.includes(n.id) || n.id.startsWith("email:"));
}

/** Required answers (by the keys the publish check uses) that the document can supply. */
export function answersRequired(key: string, answers: ImportAnswers): boolean {
  if (key === "meeting_schedule") return answers.meetings.length > 0 || !isBlank(answers.profile.schedule_notes);
  return !isBlank(answers.profile[key]);
}
