// Side-by-side comparison rows. Every row has one cell per activity, aligned in the same order,
// and missing answers read "Not provided". Nothing is ranked or scored.
import { EXPERIENCE_OPTIONS, JOIN_TYPE_OPTIONS, NATURE_OPTIONS, TEAM_FORMAT_OPTIONS, labelFor } from "./catalog";
import type { Answer } from "./catalog";
import { NOT_PROVIDED, formatAnswer, formatSeasons, formatWeeklyHours } from "./format";
import { formatPerson, parsePeople } from "./people";
import { canJoinInOctober, computeJoinStatus } from "./join-status";
import { joinInputFor } from "./join-input";
import { sortedCategories, type ActivityRecord } from "./records";
import { describeMeeting, eventTypeLabel, formatEventWhen, upcomingEvents } from "./schedule";
import { formatPlainDate } from "@/lib/dates/zoned";

/** A cell is one or more short lines of text. */
export type CompareCell = string[];
export type CompareRow = { key: string; label: string; cells: CompareCell[] };

const orNP = (value: string | null | undefined): CompareCell => (value && value.trim() ? [value] : [NOT_PROVIDED]);

const NOTE_MAX = 160;

/** "Yes" and the start of the explanation; the full text is on the activity's page. */
function answerWithNotes(answer: Answer | null, notes: string | null): CompareCell {
  const note = notes?.replace(/\s+/g, " ").trim() ?? "";
  const short = note.length > NOTE_MAX ? `${note.slice(0, NOTE_MAX).replace(/\s+\S*$/, "")}…` : note;
  return [answer || !short ? formatAnswer(answer) : "", short];
}

export function buildCompareRows(records: ActivityRecord[], timeZone: string, today: string): CompareRow[] {
  const row = (key: string, label: string, cell: (r: ActivityRecord) => CompareCell): CompareRow => ({
    key,
    label,
    cells: records.map((r) => {
      const value = cell(r).filter((line) => line.trim() !== "");
      return value.length ? value : [NOT_PROVIDED];
    }),
  });

  return [
    row("summary", "What it is", (r) => orNP(r.profile.summary)),
    row("type", "Format and categories", (r) => [r.activity.typeName, sortedCategories(r.categories).map((c) => c.name).join(", ")]),
    row("team", "Individual or team", (r) => [labelFor(TEAM_FORMAT_OPTIONS, r.profile.team_format) ?? NOT_PROVIDED]),
    row("style", "Style", (r) =>
      r.profile.natures.length ? [r.profile.natures.map((n) => labelFor(NATURE_OPTIONS, n)).join(", ")] : [NOT_PROVIDED],
    ),
    row("schedule", "Meeting schedule", (r) => {
      const lines = r.meetings.map((m) => {
        const d = describeMeeting(m);
        const extras = [d.dates, m.attendance_requirement === "OPTIONAL" ? "optional" : null, d.precisionNote].filter(Boolean);
        return `${d.title}: ${d.when}${extras.length ? ` (${extras.join(", ")})` : ""}`;
      });
      if (r.profile.schedule_notes) lines.push(r.profile.schedule_notes);
      return lines;
    }),
    row("hours", "Weekly time commitment", (r) => [formatWeeklyHours(r.profile.weekly_hours_typical, r.profile.weekly_hours_max)]),
    row("season", "Season", (r) => [formatSeasons(r.profile.seasons)]),
    row("experience", "Experience", (r) => [labelFor(EXPERIENCE_OPTIONS, r.profile.experience_level) ?? NOT_PROVIDED, r.profile.experience_notes ?? ""]),
    row("join", "How to join", (r) => {
      const method = r.profile.join_type === "OTHER" && r.profile.join_type_other ? r.profile.join_type_other : labelFor(JOIN_TYPE_OPTIONS, r.profile.join_type);
      const deadline = r.profile.join_window_end ? `Sign up by ${formatPlainDate(r.profile.join_window_end, true)}` : "";
      return [method ?? NOT_PROVIDED, deadline];
    }),
    row("can-join", "Can I join now?", (r) => {
      const status = computeJoinStatus(joinInputFor(r, timeZone), today);
      return [status.label, status.detail];
    }),
    row("october", "Can I still join in October?", (r) => [canJoinInOctober(joinInputFor(r, timeZone))?.text ?? NOT_PROVIDED]),
    row("events", "Upcoming events", (r) => {
      const upcoming = upcomingEvents(r.events, timeZone, today).filter((e) => e.event_status !== "CANCELLED");
      if (upcoming.length === 0) return ["None listed"];
      const shown = upcoming.slice(0, 3).map((e) => `${e.title} (${eventTypeLabel(e.event_type)}): ${formatEventWhen(e, timeZone)}`);
      return upcoming.length > 3 ? [...shown, `+${upcoming.length - 3} more`] : shown;
    }),
    row("service", "Service hours", (r) => answerWithNotes(r.profile.service_hours, r.profile.service_hours_notes)),
    row("travel", "Travel", (r) => answerWithNotes(r.profile.travel, r.profile.travel_notes)),
    row("dues", "Dues and fees", (r) => answerWithNotes(r.profile.dues, r.profile.dues_notes)),
    row("members", "Current members", (r) => [r.profile.approx_participants !== null ? `About ${r.profile.approx_participants}` : NOT_PROVIDED]),
    row("contact", "Contact", (r) => [...parsePeople(r.profile.sponsors).map(formatPerson), r.profile.contact_email ?? ""]),
  ];
}

/** Parses "?ids=a,b,c" into 2-4 unique ids (extra or invalid ids are ignored). */
export function parseCompareIds(raw: string | string[] | undefined): string[] {
  const values = (Array.isArray(raw) ? raw : raw ? [raw] : []).flatMap((v) => v.split(","));
  return [...new Set(values.map((v) => v.trim()).filter((v) => /^[0-9a-f-]{36}$/i.test(v)))].slice(0, 4);
}
