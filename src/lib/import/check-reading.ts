// Turns what the AI read about one club into answers for its page. Every value is checked against
// the document and against the same rules the teacher form uses, so nothing is published just
// because the AI said it, and everything saved here can also be edited there.
import { ALL_FIELDS, STEPS, SUMMARY_MAX_WORDS } from "@/lib/activities/questionnaire";
import { countWords, fieldSchema, type FormValue, type ParsedValue } from "@/lib/validation/activity";
import { checkPeople } from "./check-people";
import { checkDates, checkMeetings } from "./check-schedule";
import { cleanLink, cleanText, cutText } from "./clean-text";
import { leftoverBlanks, makeSource, plain, type Source } from "./grounding";
import { cleanClubName } from "./match";
import { NoticeList } from "./notices";
import type { ClubReading, PARTS } from "./reading-schema";
import { NOT_ON_PAGE_NOTICE, type ImportAnswers, type ImportNotice, type ImportTeacher, type SchoolFacts } from "./types";

export type CheckedReading = { answers: ImportAnswers; teachers: ImportTeacher[]; notices: ImportNotice[] };

const NAME_STEP = 1;
const ABOUT_STEP = 2;
const PEOPLE_STEP = 5;
const JOINING_STEP = 6;

const PART_STEP: Record<(typeof PARTS)[number], number> = {
  NAME: NAME_STEP,
  ABOUT: ABOUT_STEP,
  SCHEDULE: 3,
  DATES: 4,
  PEOPLE: PEOPLE_STEP,
  JOINING: JOINING_STEP,
};

const stated = <T extends string>(value: T | "NOT_STATED"): T | "" => (value === "NOT_STATED" ? "" : value);
const fieldOf = (name: string) => ALL_FIELDS.find((f) => f.name === name)!;
const stepOf = (name: string) => STEPS.find((s) => s.fields.some((f) => f.name === name))!.number;

export function checkReading(reading: ClubReading, documentText: string, headingName: string, school: SchoolFacts): CheckedReading {
  const source = makeSource(documentText);
  const notices = new NoticeList();
  const name = checkName(reading.name, headingName, source);

  const people = checkPeople(reading, documentText, source, school, notices);
  const schedule = checkMeetings(reading, documentText, source, notices);
  const dates = checkDates(reading, documentText, school, source, notices);
  const summary = checkSummary(reading, source, notices);
  const joining = checkJoining(reading);

  const values: Record<string, FormValue> = {
    summary,
    typical_session: cleanText(reading.typical_session),
    team_format: reading.individual_or_team,
    natures: [...new Set(reading.style)],
    service_hours: stated(reading.service_hours),
    schedule_notes: schedule.notes,
    seasons: reading.seasons.includes("YEAR_ROUND") ? ["YEAR_ROUND"] : [...new Set(reading.seasons)],
    sponsors: people.sponsors.map((p) => ({ name: p.name, title: p.title ?? "", email: p.email ?? "" })),
    // Students' emails are taken out of the document, and none is ever added here.
    student_leaders: people.leaders.map((p) => ({ name: p.name, title: p.title ?? "", email: "" })),
    website_url: checkLink(reading.website, "website", PEOPLE_STEP, source, notices),
    social_links: reading.social_links
      .slice(0, 10)
      .map((link) => checkLink(link, "social media link", PEOPLE_STEP, source, notices))
      .filter(Boolean)
      .join("\n"),
    ...joining,
    join_window_end: dates.signUpDeadline ?? "",
    approx_participants: readCount(reading.member_count, source),
    signup_url: checkLink(reading.sign_up_link, "sign-up link", JOINING_STEP, source, notices),
  };

  // Long texts are the AI's copy of the document's words: anything in them that the document
  // doesn't have is worth a look.
  for (const field of ["typical_session", "schedule_notes", "join_window_note"]) {
    checkWording(String(values[field] ?? ""), fieldOf(field).label, stepOf(field), source, notices);
  }

  const profile = saveable(values, notices);

  for (const { note, part } of reading.unclear) notices.check(PART_STEP[part], note);
  for (const { line } of leftoverBlanks(documentText)) {
    notices.info(ABOUT_STEP, "The document still has a blank here that nobody filled in, so it was left out.", { quote: line });
  }
  const notOnPage = reading.not_on_page.map(cleanText).filter(Boolean);
  if (notOnPage.length > 0) {
    notices.info(ABOUT_STEP, "In the document, but not on the page", { id: NOT_ON_PAGE_NOTICE, list: notOnPage });
  }

  return {
    answers: {
      name,
      ...checkChoices(reading, school),
      tags: checkTags(reading, name, source),
      profile,
      meetings: schedule.meetings,
      events: dates.events,
    },
    teachers: people.teachers,
    notices: notices.list,
  };
}

function checkName(read: string, heading: string, source: Source): string {
  const name = cleanClubName(read);
  const best = name.length >= 2 && source.overlap(name) >= 0.5 ? name : cleanClubName(heading);
  return best.slice(0, 120).trim();
}

/** The document rarely says these, so they are the AI's choice and the admin can change them. */
function checkChoices(reading: ClubReading, school: SchoolFacts) {
  const format = school.formats.find((f) => f.code === reading.format) ?? school.formats.find((f) => f.code === "OTHER") ?? school.formats[0];
  const category = school.categories.find((c) => c.code === reading.main_category) ?? school.categories.find((c) => c.code === "MISCELLANEOUS") ?? school.categories[0];
  if (!format || !category) throw new Error("This school has no activity formats or categories yet.");
  const others = school.categories.filter((c) => c.id !== category.id && reading.other_categories.some((code) => code === c.code));
  return { activity_type_id: format.id, primary_category_id: category.id, additional_category_ids: others.slice(0, 2).map((c) => c.id) };
}

/** Group names and topics, so searching "jazz" finds the band page. */
function checkTags(reading: ClubReading, name: string, source: Source): string[] {
  const tags = [...reading.group_names, ...reading.search_words]
    .map((t) => t.replace(/,/g, " ").replace(/\s+/g, " ").trim().toLowerCase())
    .filter((t) => t.length >= 2 && t.length <= 30 && source.has(t) && !plain(name).includes(plain(t)));
  return [...new Set(tags)].slice(0, 20);
}

/** What the club is, followed by what it does during the year, as far as that fits in a summary. */
function checkSummary(reading: ClubReading, source: Source, notices: NoticeList): string {
  const maxLength = fieldOf("summary").maxLength ?? 2500;
  const all = [reading.summary, reading.what_we_do].map(cleanText).filter(Boolean).join("\n\n");
  const [summary, rest] = cutText(all, (t) => countWords(t) <= SUMMARY_MAX_WORDS && t.length <= maxLength);
  if (rest) notices.info(ABOUT_STEP, `A summary can have ${SUMMARY_MAX_WORDS} words, so the end of the document's description was left out.`, { quote: rest });
  checkWording(summary, "Summary", ABOUT_STEP, source, notices);
  return summary;
}

/** Flags a text that says things the document doesn't. */
function checkWording(text: string, label: string, step: number, source: Source, notices: NoticeList) {
  if (!text) return;
  const missing = source.unsupported(text);
  if (missing.length > 0) {
    notices.check(step, `“${label}” mentions ${missing.slice(0, 4).join(", ")}, which isn't in the document. Please check it.`, { quote: text });
  } else if (countWords(text) >= 8 && source.overlap(text) < 0.7) {
    notices.check(step, `“${label}” uses words that aren't in the document. Please read it before publishing.`, { quote: text });
  }
}

function checkLink(raw: string, label: string, step: number, source: Source, notices: NoticeList): string {
  const link = cleanLink(raw);
  if (!link) return "";
  if (source.has(link.replace(/^https?:\/\//i, ""))) return link;
  notices.check(step, `A ${label} was left out because it isn't in the document as written.`, { quote: link });
  return "";
}

function checkJoining(reading: ClubReading): Record<string, FormValue> {
  const note = cleanText(reading.join_note);
  const joinType = stated(reading.how_to_join);
  // "Other" needs an explanation; when the note is short it is that explanation.
  const explains = joinType === "OTHER" && note.length > 0 && note.length <= 200;
  return {
    join_type: joinType === "OTHER" && !note ? "" : joinType,
    join_type_other: explains ? note : "",
    join_any_time: stated(reading.can_join_any_time),
    join_window_note: explains ? "" : note,
  };
}

/** "About 45" -> "45", if the document has that number. */
function readCount(raw: string, source: Source): string {
  const number = /\d+/.exec(raw.replace(/,/g, ""))?.[0];
  return number && Number(number) > 0 && source.unsupported(number).length === 0 ? String(Number(number)) : "";
}

/** Applies the teacher form's own rules. Texts that are too long are cut after a whole sentence. */
function saveable(values: Record<string, FormValue>, notices: NoticeList): Record<string, ParsedValue> {
  const profile: Record<string, ParsedValue> = {};
  for (const [name, value] of Object.entries(values)) {
    const field = fieldOf(name);
    let given = value;
    if (typeof given === "string" && field.kind === "textarea" && field.maxLength && given.length > field.maxLength) {
      const max = field.maxLength;
      given = cutText(given, (t) => t.length <= max)[0];
      notices.check(stepOf(name), `“${field.label}” was too long for the page, so the end of it was left out.`);
    }
    const result = fieldSchema(field, { activityTypeIds: [], categoryIds: [] }).safeParse(given);
    if (result.success) {
      profile[name] = result.data;
    } else {
      profile[name] = Array.isArray(value) || field.kind === "lines" ? [] : null;
      notices.check(stepOf(name), `“${field.label}” couldn't be saved. Please add it by hand.`, typeof value === "string" ? { quote: value } : {});
    }
  }
  return profile;
}
