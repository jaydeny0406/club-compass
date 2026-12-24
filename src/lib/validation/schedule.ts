// Validation for recurring meetings and dated events. Inputs are form strings; outputs are rows.
import { z } from "zod";
import { addDays, isValidDateString, isValidTimeString, zonedDateTimeToUtc } from "@/lib/dates/zoned";
import { isOnTimeStep } from "@/lib/dates/time-step";
import { ATTENDANCE_OPTIONS, EVENT_STATUS_OPTIONS, EVENT_TYPE_OPTIONS, MONTH_WEEK_OPTIONS, PRECISION_OPTIONS, RECURRENCE_OPTIONS } from "@/lib/activities/schedule";
import { SEASON_OPTIONS } from "@/lib/activities/catalog";

const text = (max: number, message = `Keep this under ${max} characters.`) =>
  z
    .preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().max(max, message))
    .transform((v) => (v === "" ? null : v));

const choice = <T extends string>(values: readonly T[], message: string) =>
  z.preprocess((v) => (typeof v === "string" ? v : ""), z.string()).refine((v): v is T => (values as readonly string[]).includes(v), message) as unknown as z.ZodType<T>;

const optionalDate = z
  .preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string())
  .refine((v) => v === "" || isValidDateString(v), "Enter a valid date.")
  .transform((v) => (v === "" ? null : v));

const optionalTime = z
  .preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string())
  .refine((v) => v === "" || (isValidTimeString(v) && isOnTimeStep(v)), "Choose a time in 5-minute steps.")
  .transform((v) => (v === "" ? null : v.slice(0, 5)));

const values = <T extends string>(options: { value: T }[]) => options.map((o) => o.value);
const asList = (v: unknown) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);

const meetingBase = z.object({
  title: text(80),
  recurrence_type: choice(values(RECURRENCE_OPTIONS), "Choose how often it meets."),
  weekdays: z
    .preprocess(asList, z.array(z.coerce.number().int().min(1).max(7)))
    .transform((days) => Array.from(new Set(days)).sort((a, b) => a - b)),
  month_weeks: z
    .preprocess(asList, z.array(z.coerce.number().int()))
    .transform((weeks) => MONTH_WEEK_OPTIONS.map((w) => w.value).filter((w) => weeks.includes(w))),
  start_time: optionalTime,
  end_time: optionalTime,
  start_date: optionalDate,
  end_date: optionalDate,
  season: z
    .preprocess((v) => (typeof v === "string" ? v : ""), z.string())
    .refine((v) => v === "" || values(SEASON_OPTIONS).includes(v as never), "Choose a season.")
    .transform((v) => (v === "" ? null : (v as (typeof SEASON_OPTIONS)[number]["value"]))),
  location: text(200),
  attendance_requirement: choice(values(ATTENDANCE_OPTIONS), "Choose whether attendance is required."),
  schedule_precision: choice(values(PRECISION_OPTIONS), "Choose how exact the times are."),
  notes: text(1000),
});

/** `endTimeOptional`: meetings that came from a document without one can be saved as they are. */
function createMeetingSchema({ endTimeOptional }: { endTimeOptional: boolean }) {
  return meetingBase
    .superRefine((m, ctx) => {
      if (m.recurrence_type === "VARIES") {
        if (!m.notes) ctx.addIssue({ code: "custom", path: ["notes"], message: "Explain how the schedule varies." });
        return;
      }
      // "See the announcements for each month's date" is a fine answer for a monthly meeting.
      const explained = m.recurrence_type === "MONTHLY" && Boolean(m.notes);
      if (m.weekdays.length === 0 && !explained) {
        ctx.addIssue({ code: "custom", path: ["weekdays"], message: m.recurrence_type === "MONTHLY" ? "Choose a day, or explain it in the notes." : "Choose at least one day." });
      }
      if (!m.start_time && !explained) {
        ctx.addIssue({ code: "custom", path: ["start_time"], message: m.recurrence_type === "MONTHLY" ? "Choose a start time, or explain it in the notes." : "Choose a start time." });
      }
      if (!m.end_time && !endTimeOptional && (m.start_time || !explained)) ctx.addIssue({ code: "custom", path: ["end_time"], message: "Choose an end time." });
      if (m.end_time && !m.start_time && explained) ctx.addIssue({ code: "custom", path: ["start_time"], message: "Choose a start time." });
      if (m.start_time && m.end_time && m.end_time <= m.start_time) {
        ctx.addIssue({ code: "custom", path: ["end_time"], message: "End time must be after the start time." });
      }
      if (m.start_date && m.end_date && m.end_date < m.start_date) {
        ctx.addIssue({ code: "custom", path: ["end_date"], message: "The last date can't be before the first date." });
      }
    })
    .transform((m) =>
      m.recurrence_type === "VARIES"
        ? { ...m, weekdays: [] as number[], month_weeks: [] as number[], start_time: null, end_time: null }
        : m.recurrence_type === "MONTHLY"
          ? m
          : { ...m, month_weeks: [] as number[] },
    );
}

export const meetingSchema = createMeetingSchema({ endTimeOptional: false });
export const meetingWithoutEndSchema = createMeetingSchema({ endTimeOptional: true });

export type MeetingInput = z.infer<typeof meetingSchema>;

const eventBase = z.object({
  title: z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().min(1, "Enter a title.").max(120, "Keep the title under 120 characters.")),
  event_type: choice(values(EVENT_TYPE_OPTIONS), "Choose the type of event."),
  date: z.preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string()).refine(isValidDateString, "Enter the date."),
  end_date: optionalDate,
  all_day: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
  start_time: optionalTime,
  end_time: optionalTime,
  location: text(200),
  attendance_requirement: choice(values(ATTENDANCE_OPTIONS), "Choose whether attendance is required."),
  event_status: choice(values(EVENT_STATUS_OPTIONS), "Choose a status."),
  description: text(2000),
  external_url: z
    .preprocess((v) => (typeof v === "string" ? v.trim() : ""), z.string().max(500))
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a full link starting with https://")
    .transform((v) => (v === "" ? null : v)),
  travel_note: text(500),
  show_on_calendar: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
});

/** Builds an event schema that converts local school date/times to UTC instants. */
export function eventSchema(timeZone: string) {
  return eventBase
    .superRefine((e, ctx) => {
      if (!e.all_day && !e.start_time) ctx.addIssue({ code: "custom", path: ["start_time"], message: "Choose a start time, or mark it all day." });
      const endDate = e.end_date ?? e.date;
      if (e.end_date && e.end_date < e.date) ctx.addIssue({ code: "custom", path: ["end_date"], message: "The end date can't be before the start date." });
      if (!e.all_day && e.start_time && e.end_time && endDate === e.date && e.end_time <= e.start_time) {
        ctx.addIssue({ code: "custom", path: ["end_time"], message: "End time must be after the start time." });
      }
    })
    .transform((e) => {
      const endDate = e.end_date ?? e.date;
      const starts = e.all_day ? zonedDateTimeToUtc(e.date, "00:00", timeZone) : zonedDateTimeToUtc(e.date, e.start_time!, timeZone);
      const ends = e.all_day
        ? zonedDateTimeToUtc(addDays(endDate, 1), "00:00", timeZone)
        : e.end_time
          ? zonedDateTimeToUtc(endDate, e.end_time, timeZone)
          : null;
      return {
        title: e.title,
        event_type: e.event_type,
        starts_at: starts.toISOString(),
        ends_at: ends ? ends.toISOString() : null,
        all_day: e.all_day,
        location: e.location,
        attendance_requirement: e.attendance_requirement,
        event_status: e.event_status,
        description: e.description,
        external_url: e.external_url,
        travel_note: e.travel_note,
        show_on_calendar: e.show_on_calendar,
      };
    });
}

export type EventRow = z.output<ReturnType<typeof eventSchema>>;

export function issuesToErrors(issues: z.core.$ZodIssue[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0] ?? "_form")] ??= issue.message;
  return errors;
}
