// Checks when a club meets and its dated events. Times and dates have to be in the document, fit
// together, and make sense for this school year. Nothing is guessed: what can't be stored as a
// proper meeting time is shown in the document's own words instead.
import { formatTime, formatTimeRange, WEEKDAYS, type EventType, type RecurrenceType } from "@/lib/activities/schedule";
import { addDays, formatPlainDate, isValidDateString, isValidTimeString } from "@/lib/dates/zoned";
import { TIME_STEP_MINUTES } from "@/lib/dates/time-step";
import { eventSchema, meetingWithoutEndSchema } from "@/lib/validation/schedule";
import { cleanText } from "./clean-text";
import { doubtAboutTime, mentionsDate, mentionsDay, plain, type Source } from "./grounding";
import type { NoticeList } from "./notices";
import { DAY_CODES, type ClubReading, type ReadDate, type ReadMeeting } from "./reading-schema";
import type { ImportEvent, ImportMeeting, SchoolFacts } from "./types";

const SCHEDULE_STEP = 3;
const DATES_STEP = 4;
const JOINING_STEP = 6;
const MAX_MEETINGS = 12;
const MAX_EVENTS = 60;
const LONGEST_MEETING_MINUTES = 5 * 60;

const RECURRENCE: Record<ReadMeeting["how_often"], RecurrenceType> = {
  WEEKLY: "WEEKLY",
  EVERY_OTHER_WEEK: "BIWEEKLY",
  MONTHLY: "MONTHLY",
  VARIES: "VARIES",
};
const WEEK_NUMBER = { FIRST: 1, SECOND: 2, THIRD: 3, FOURTH: 4, LAST: -1 } as const;

/** 1 = Monday, as everywhere in the app. */
const dayNumber = (code: (typeof DAY_CODES)[number]) => DAY_CODES.indexOf(code) + 1;
const dayName = (day: number) => WEEKDAYS.find((d) => d.value === day)?.long ?? "";

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "7:05" -> "07:05"; null when it isn't a time. */
function readTime(raw: string): string | null {
  const time = /^\d:\d\d/.test(raw.trim()) ? `0${raw.trim()}` : raw.trim();
  return isValidTimeString(time) ? time.slice(0, 5) : null;
}

type Times = { start: string | null; end: string | null };

/** Checks a start and end time against the document and each other. */
function checkTimes(raw: { start_time: string; end_time: string; words: string }, step: number, source: Source, notices: NoticeList): Times {
  const quote = raw.words;
  const settle = (time: string | null): string | null => {
    if (!time) return null;
    if (!source.hasTime(time)) notices.check(step, `${formatTime(time)} isn't written like that in the document. Please check the time.`, { quote });
    // The last step of the day is 11:55 PM.
    const rounded = toTime(Math.min(Math.round(toMinutes(time) / TIME_STEP_MINUTES) * TIME_STEP_MINUTES, 24 * 60 - TIME_STEP_MINUTES));
    if (rounded !== time) notices.info(step, `The document says ${formatTime(time)}. Times here are in 5-minute steps, so the page says ${formatTime(rounded)}.`);
    return rounded;
  };
  const start = settle(readTime(raw.start_time));
  let end = settle(readTime(raw.end_time));
  if (!start) return { start: null, end: null };

  const doubt = doubtAboutTime(quote, start);
  if (doubt === "MIXED") {
    notices.check(step, `The document mixes morning and afternoon here. The page says ${formatTimeRange(start, end)}. Please check it.`, { quote });
  } else if (doubt) {
    notices.check(step, `The page says ${formatTime(start)}, but the document seems to mean ${doubt === "SHOULD_BE_MORNING" ? "the morning" : "later in the day"}. Please check it.`, { quote });
  } else if (start < "06:00" || start > "21:30") {
    notices.check(step, `${formatTime(start)} is an unusual time for a school activity. Please check it.`, { quote });
  }
  if (end && end <= start) {
    notices.check(step, `The end time in the document (${formatTime(end)}) is before the start time (${formatTime(start)}), so it was left out.`, { quote });
    end = null;
  } else if (end && toMinutes(end) - toMinutes(start) > LONGEST_MEETING_MINUTES && step === SCHEDULE_STEP) {
    notices.check(step, `This meeting would last from ${formatTimeRange(start, end)}. Please check it.`, { quote });
  }
  return { start, end };
}

const blankToNull = (text: string, max: number) => cleanText(text).slice(0, max).trim() || null;

/** Adds a piece of text unless it is already there. */
function addNote(notes: string[], text: string) {
  const tidy = cleanText(text);
  if (tidy && !notes.some((n) => plain(n).includes(plain(tidy)))) notes.push(tidy);
}

export type CheckedSchedule = { meetings: ImportMeeting[]; notes: string };

export function checkMeetings(reading: ClubReading, documentText: string, source: Source, notices: NoticeList): CheckedSchedule {
  const meetings: ImportMeeting[] = [];
  const notes: string[] = [];
  addNote(notes, reading.schedule_note);

  for (const given of reading.meetings.slice(0, MAX_MEETINGS)) {
    const quote = given.words;
    const title = blankToNull(given.name, 80);
    const weekdays = [...new Set(given.days.map(dayNumber))].sort((a, b) => a - b);
    const location = blankToNull(given.place, 200);
    const times = checkTimes(given, SCHEDULE_STEP, source, notices);
    const howOften = RECURRENCE[given.how_often];
    const explanation = blankToNull(given.note || given.words, 1000);

    const complete = weekdays.length > 0 && times.start !== null;
    const row =
      howOften !== "VARIES" && (complete || (howOften === "MONTHLY" && weekdays.length > 0 && explanation))
        ? {
            title,
            recurrence_type: howOften,
            weekdays,
            month_weeks: howOften === "MONTHLY" ? given.weeks_of_month.map((w) => WEEK_NUMBER[w]) : [],
            start_time: times.start,
            end_time: times.end,
            start_date: null,
            end_date: null,
            season: given.season === "NOT_STATED" ? null : given.season,
            location,
            // Documents rarely say whether attendance is required; "It varies" isn't shown to students.
            attendance_requirement: "VARIES",
            schedule_precision: "EXACT",
            notes: complete ? blankToNull(given.note, 1000) : explanation,
          }
        : null;
    const saved = row ? meetingWithoutEndSchema.safeParse(row) : null;

    if (!saved?.success) {
      // No day, no time, or no pattern: students see the document's own words.
      const own = source.has(given.words) ? given.words : given.note || given.words;
      addNote(notes, title && !plain(own).includes(plain(title)) ? `${title}: ${own}` : own);
      if (given.note !== own) addNote(notes, given.note);
      if (location && !plain(notes.join(" ")).includes(plain(location))) addNote(notes, `Where: ${location}`);
      if (howOften !== "VARIES") {
        const missing = weekdays.length === 0 ? "day" : "start time";
        notices.info(SCHEDULE_STEP, `The document gives no ${missing} for this, so the page shows its own words. Add the ${missing} if you know it.`, { quote });
      }
      continue;
    }

    const unknown = weekdays.filter((day) => !mentionsDay(documentText, day)).map(dayName);
    if (unknown.length > 0) notices.check(SCHEDULE_STEP, `The document doesn't clearly say ${unknown.join(" or ")}. Please check the day.`, { quote });
    if (location && (source.unsupported(location).length > 0 || source.overlap(location) < 0.5)) {
      notices.check(SCHEDULE_STEP, `The place “${location}” isn't written like that in the document. Please check it.`, { quote });
    }
    if (!times.start) notices.info(SCHEDULE_STEP, "The document gives no start time for this. Add the start time if you know it.", { quote });
    else if (!times.end) notices.info(SCHEDULE_STEP, "The document gives no end time, so students only see when it starts.", { quote });
    meetings.push(saved.data);
  }
  return { meetings, notes: notes.join("\n") };
}

// ------------------------------------------------------------------------------------- dates

/** The day of the week of a date, 1 = Monday. */
const weekdayOf = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

const toDate = (year: number, month: number, day: number) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** A month and day in this school year: August to December is its first year, the rest its second. */
function inSchoolYear(month: number, day: number, school: Pick<SchoolFacts, "yearStart" | "yearEnd">): string {
  const first = Number(school.yearStart.slice(0, 4));
  const last = Number(school.yearEnd.slice(0, 4));
  const early = toDate(first, month, day);
  // Summer events shortly before school starts still belong to this year.
  return early >= addDays(school.yearStart, -45) ? early : toDate(last, month, day);
}

export type CheckedDates = { events: ImportEvent[]; signUpDeadline: string | null };

export function checkDates(reading: ClubReading, documentText: string, school: SchoolFacts, source: Source, notices: NoticeList): CheckedDates {
  const events: ImportEvent[] = [];
  let signUpDeadline: string | null = null;
  let past = 0;
  const schema = eventSchema(school.timeZone);

  for (const given of reading.dates.slice(0, MAX_EVENTS)) {
    const quote = given.words;
    const title = (cleanText(given.title) || "Event").slice(0, 120);
    const isDeadline = given.kind === "SIGN_UP_DEADLINE";
    const step = isDeadline ? JOINING_STEP : DATES_STEP;

    const writtenYear = /^20\d\d$/.test(given.year) && source.has(given.year) ? Number(given.year) : null;
    const date = writtenYear ? toDate(writtenYear, given.month, given.day) : inSchoolYear(given.month, given.day, school);
    if (!isValidDateString(date) || !mentionsDate(documentText, given.month, given.day)) {
      notices.check(step, `A date for “${title}” wasn't clear, so it was left out.`, { quote });
      continue;
    }
    const shown = formatPlainDate(date, true);
    if (date < addDays(school.yearStart, -45) || date > addDays(school.yearEnd, 90)) {
      notices.info(step, `“${title}” is dated ${shown}, which isn't in this school year, so it was left out.`, { quote });
      continue;
    }
    if (given.weekday !== "NOT_STATED" && dayNumber(given.weekday) !== weekdayOf(date)) {
      notices.check(
        step,
        `The document says ${dayName(dayNumber(given.weekday))} for “${title}”, but ${shown} is a ${dayName(weekdayOf(date))}. It was left out. Add it once you know the right day.`,
        { quote },
      );
      continue;
    }
    if (isDeadline) {
      // Kept even when it has passed: that is how students see that sign-up is closed.
      if (!signUpDeadline || date > signUpDeadline) signUpDeadline = date;
      continue;
    }

    const lastDay = readLastDay(given, date);
    const keepPast = given.kind === "TRYOUT" || given.kind === "AUDITION" || given.kind === "APPLICATION_DEADLINE";
    if ((lastDay ?? date) < school.today && !keepPast) {
      past += 1;
      continue;
    }

    const times = checkTimes(given, DATES_STEP, source, notices);
    const saved = schema.safeParse({
      title,
      event_type: given.kind as EventType,
      date,
      end_date: lastDay ?? "",
      all_day: times.start === null,
      start_time: times.start ?? "",
      end_time: times.end ?? "",
      location: blankToNull(given.place, 200) ?? "",
      attendance_requirement: "VARIES",
      event_status: given.confirmed === "NO" ? "TENTATIVE" : "CONFIRMED",
      description: blankToNull(given.note, 2000) ?? "",
      external_url: "",
      travel_note: "",
      show_on_calendar: true,
    });
    if (!saved.success) {
      notices.check(DATES_STEP, `“${title}” on ${shown} couldn't be added. Please add it by hand.`, { quote });
      continue;
    }
    const event: ImportEvent = saved.data;
    if (!events.some((e) => plain(e.title) === plain(event.title) && e.starts_at === event.starts_at)) events.push(event);
  }

  if (past > 0) notices.info(DATES_STEP, past === 1 ? "One date that has already passed was left out." : `${past} dates that have already passed were left out.`);
  return { events, signUpDeadline };
}

/** The last day of something that lasts several days; null when it is one day or doesn't add up. */
function readLastDay(given: ReadDate, date: string): string | null {
  if (!given.last_day) return null;
  const month = given.last_month || given.month;
  const year = Number(date.slice(0, 4)) + (month < given.month ? 1 : 0);
  const last = toDate(year, month, given.last_day);
  return isValidDateString(last) && last > date && last <= addDays(date, 60) ? last : null;
}
