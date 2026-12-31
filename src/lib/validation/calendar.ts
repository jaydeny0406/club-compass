// Validation for the calendar: a student's own events, and the school's hours and days off. The
// database checks the same rules once more.
import { z } from "zod";
import { firstDayFrom } from "@/lib/calendar/items";
import { EVENT_KINDS } from "@/lib/calendar/kinds";
import { isCalendarDay } from "@/lib/calendar/week";
import { addDays } from "@/lib/dates/zoned";
import { asList, choice, isId, oneLine, optionalDate, optionalTime } from "./fields";

const weekdays = (last: number) =>
  z.preprocess(asList, z.array(z.coerce.number().int().min(1).max(last))).transform((days) => [...new Set(days)].sort((a, b) => a - b));
const text = (max: number, message: string) => z.preprocess(oneLine, z.string().min(1, message).max(max, `Keep this under ${max} characters.`));
const day = (message: string) => z.preprocess(oneLine, z.string().min(1, message)).refine((v) => v === "" || isCalendarDay(v), "Enter a valid date.");
const optionalDay = optionalDate.refine((v) => v === null || isCalendarDay(v), "Enter a valid date.");

type Issues = { addIssue: (issue: { code: "custom"; path: string[]; message: string }) => void };
const refuse = (ctx: Issues, field: string, message: string) => ctx.addIssue({ code: "custom", path: [field], message });

/** 12:00 AM as the end is midnight at the end of the day. */
const endsAfter = (start: string, end: string) => end > start || end === "00:00";

export const personalEventSchema = z
  .object({
    title: text(80, "Enter a title."),
    kind: choice(EVENT_KINDS.map((k) => k.value), "Choose what kind it is."),
    date: day("Choose the day."),
    start_time: optionalTime,
    end_time: optionalTime,
    repeats: z.preprocess((v) => v === "yes", z.boolean()),
    weekdays: weekdays(7),
    until: optionalDay,
    /** Days that were taken out before, as far as the form knows. */
    skipped: z.preprocess(asList, z.array(z.string().refine(isCalendarDay)).max(1000)),
    location: z.preprocess(oneLine, z.string().max(120, "Keep this under 120 characters.")),
  })
  .superRefine((e, ctx) => {
    if (!e.start_time) refuse(ctx, "start_time", "Choose when it starts.");
    if (!e.end_time) refuse(ctx, "end_time", "Choose when it ends.");
    if (e.start_time && e.end_time && !endsAfter(e.start_time, e.end_time)) refuse(ctx, "end_time", "It has to end after it starts, at 12:00 AM at the latest.");
    if (!e.repeats) return;
    if (e.weekdays.length === 0) refuse(ctx, "weekdays", "Choose at least one day.");
    else if (e.until && e.until < e.date) refuse(ctx, "until", "The last day can’t be before the first day.");
    else if (e.until && firstDayFrom(e.date, e.weekdays) > e.until) refuse(ctx, "until", "None of the days you chose is before this date.");
  })
  .transform((e) => ({
    title: e.title,
    kind: e.kind,
    start_date: e.date,
    start_time: e.start_time!,
    end_time: e.end_time!,
    weekdays: e.repeats ? e.weekdays : [],
    end_date: e.repeats ? e.until : null,
    skipped_dates: e.repeats ? e.skipped : [],
    location: e.location || null,
  }));

export type PersonalEventInput = z.output<typeof personalEventSchema>;

export const calendarSettingsSchema = z.object({ showSchool: z.boolean(), hiddenClubs: z.array(z.custom<string>(isId)).max(1000) });

/** The same hours for one or more weekdays, or no school on them. */
export const schoolHoursSchema = z
  .object({
    weekdays: weekdays(5),
    open: z.preprocess((v) => v !== "no", z.boolean()),
    start_time: optionalTime,
    end_time: optionalTime,
  })
  .superRefine((h, ctx) => {
    if (h.weekdays.length === 0) refuse(ctx, "weekdays", "Choose at least one day.");
    if (!h.open) return;
    if (!h.start_time) refuse(ctx, "start_time", "Choose when school starts.");
    if (!h.end_time) refuse(ctx, "end_time", "Choose when school ends.");
    if (h.start_time && h.end_time && h.end_time <= h.start_time) refuse(ctx, "end_time", "School has to end after it starts.");
  })
  .transform((h) => ({ weekdays: h.weekdays, hours: h.open ? { start_time: h.start_time!, end_time: h.end_time! } : null }));

export const dayOffSchema = z
  .object({ name: text(60, "Enter a name, such as Winter break."), first_date: day("Choose the day."), last_date: optionalDay })
  .superRefine((d, ctx) => {
    if (!d.last_date || !isCalendarDay(d.first_date)) return;
    if (d.last_date < d.first_date) refuse(ctx, "last_date", "The last day can’t be before the first day.");
    else if (d.last_date > addDays(d.first_date, 366)) refuse(ctx, "last_date", "That is more than a year. Check the dates.");
  })
  .transform((d) => ({ ...d, last_date: d.last_date ?? d.first_date }));
