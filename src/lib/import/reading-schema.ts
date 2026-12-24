// What the AI returns. First an outline of the document (which lines belong to which club), then one
// reading per club. The API enforces these shapes, and we check every value again afterwards
// (check-reading.ts). There are no "null" values: "" and NOT_STATED mean the document doesn't say.
import { z } from "zod";

/** Codes from the seeded lists of formats and categories (supabase/migrations). */
export const FORMAT_CODES = [
  "CLUB", "ACADEMIC_TEAM", "COMPETITION_TEAM", "PERFORMING_ARTS", "PUBLICATION_MEDIA", "SERVICE_ORGANIZATION",
  "STUDENT_GOVERNMENT", "RECREATION", "OTHER",
] as const;
export const CATEGORY_CODES = [
  "STEM", "ARTS", "HUMANITIES", "BUSINESS", "LANGUAGE_CULTURE", "RECREATION", "MEDICAL", "SERVICE_LEADERSHIP", "MISCELLANEOUS",
] as const;

// ------------------------------------------------------------------------------ 1. the outline

export const outlineSchema = z.object({
  entries: z
    .array(
      z.object({
        name: z.string().describe("The name as the document writes it, without the school year."),
        start_line: z.number().int().describe("First line about it (its heading, or its first line)."),
        end_line: z.number().int().describe("Last line about it, before the next one starts."),
        kind: z
          .enum(["CLUB", "SPORT", "LISTED_ONLY", "OTHER"])
          .describe(
            "CLUB: a club, team, society, ensemble or other activity with some information. SPORT: a school athletics team (Girls' Tennis, Varsity Football). LISTED_ONLY: only a name, for example in a table of contents. OTHER: not an activity (introduction, rules, contact page).",
          ),
      }),
    )
    .describe("Everything in the document, in order."),
  shared_lines: z
    .array(z.number().int())
    .describe("Lines with a rule that applies to every club, such as \"All clubs meet after school at 3:15 unless noted.\" Usually empty."),
});
export type Outline = z.infer<typeof outlineSchema>;
export type OutlineEntry = Outline["entries"][number];

// ------------------------------------------------------------------------------ 2. one club

const YES_NO = ["YES", "NO", "VARIES", "NOT_STATED"] as const;
export const DAY_CODES = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
export const WEEK_CODES = ["FIRST", "SECOND", "THIRD", "FOURTH", "LAST"] as const;
const SEASONS = ["FALL", "WINTER", "SPRING", "SUMMER", "YEAR_ROUND"] as const;
export const DATE_KINDS = [
  "GAME", "MEET", "COMPETITION", "TOURNAMENT", "PERFORMANCE", "CONCERT", "VOLUNTEER_EVENT", "TRYOUT", "AUDITION",
  "APPLICATION_DEADLINE", "SIGN_UP_DEADLINE", "SPECIAL_MEETING", "CONFERENCE", "OTHER",
] as const;
export const PARTS = ["NAME", "ABOUT", "SCHEDULE", "DATES", "PEOPLE", "JOINING", "EXTRAS"] as const;

const text = (description: string) => z.string().describe(description);
const words = "The exact words in the document this comes from, copied as written.";

export const clubReadingSchema = z.object({
  name: text("The club's name as written, without the school year."),
  group_names: z
    .array(z.string())
    .describe("Only when this write-up covers several groups (a page about bands: \"Wind Ensemble\", \"Jazz Band\"): each group's name. Otherwise empty."),

  summary: text(
    "What the club is and what students do, for a student who has never heard of it. At most 200 words. Use the document's own sentences; leave out meeting times, contact details and anything that has its own field below.",
  ),
  what_we_do: text("Its activities, projects, traditions, trips and fundraisers, in the document's words. One per line starting with \"- \" when there are several."),
  typical_session: text("What a normal meeting or practice looks like, if the document describes one."),

  format: z.enum(FORMAT_CODES).describe("The best fit. The document rarely says, so choose."),
  main_category: z.enum(CATEGORY_CODES).describe("The best fit. The document rarely says, so choose."),
  other_categories: z.array(z.enum(CATEGORY_CODES)).describe("Up to 2 more categories that clearly fit. Usually empty."),
  individual_or_team: z.enum(["INDIVIDUAL", "TEAM", "BOTH"]).describe("Whether students mostly take part on their own, as a team or group, or both. Choose the best fit."),
  style: z
    .array(z.enum(["COMPETITIVE", "RECREATIONAL", "SERVICE", "CREATIVE", "ACADEMIC"]))
    .describe("Only what the document clearly shows. COMPETITIVE only if members compete against others."),

  teachers: z
    .array(z.object({ name: z.string(), email: text("Copied exactly, or \"\"."), title: text("Such as \"Head coach\", or \"\".") }))
    .describe("Every teacher, coach, sponsor or adviser. Never students."),
  student_leaders: z
    .array(z.object({ name: z.string(), title: text("Such as \"President\", or \"\".") }))
    .describe("Students who lead the club. Someone next to \"[student email removed]\" is a student."),
  club_email: text("An email address for the club itself, not one person's. Copied exactly."),
  website: text("The club's own website. Copied exactly."),
  social_links: z.array(z.string()).describe("Links to its social media pages, copied exactly. An account name without a link goes in stay_in_touch."),
  stay_in_touch: text("How members get news: a Google Classroom or Remind code, a group chat, social media account names, morning announcements. In the document's words."),

  meetings: z
    .array(
      z.object({
        name: text("Only if the document names it (\"Practice\", \"Board meeting\", a group's name). Otherwise \"\"."),
        how_often: z.enum(["WEEKLY", "EVERY_OTHER_WEEK", "MONTHLY", "VARIES"]).describe("VARIES: no regular pattern."),
        days: z.array(z.enum(DAY_CODES)),
        weeks_of_month: z.array(z.enum(WEEK_CODES)).describe("Only for MONTHLY, only if the document says which week (\"second Wednesday\"). Otherwise empty."),
        start_time: text("24-hour \"HH:MM\". Work out AM or PM from the words around it (\"after school\", \"before school\"). \"\" if no start time is given. Never guess a time."),
        end_time: text("24-hour \"HH:MM\", or \"\" if no end time is given. Never guess a time."),
        place: text("Room or place, or \"\"."),
        note: text("Anything else about this meeting that a student needs, or \"\"."),
        words: text(words),
        season: z.enum([...SEASONS, "NOT_STATED"]).describe("Only if this meeting is for one season."),
      }),
    )
    .describe("Regular meetings and practices. One entry per different time: \"Mondays at 7 AM and Tuesdays at 3:15\" is two."),
  schedule_note: text("Anything about the schedule that doesn't fit a meeting above, in the document's words. If the document gives no meeting time at all, copy whatever it says about when the club meets."),

  dates: z
    .array(
      z.object({
        title: text("Short, such as \"Fall concert\" or \"First meeting\"."),
        kind: z.enum(DATE_KINDS).describe("SIGN_UP_DEADLINE: the last day to join or register. SPECIAL_MEETING: a first meeting or information night."),
        month: z.number().int(),
        day: z.number().int(),
        year: text("Four digits, only if the document writes the year. Otherwise \"\"."),
        weekday: z.enum([...DAY_CODES, "NOT_STATED"]).describe("Only if the document writes the weekday, even if it looks wrong."),
        last_month: z.number().int().describe("For something lasting several days: the month it ends. Otherwise 0."),
        last_day: z.number().int().describe("For something lasting several days: the day it ends. Otherwise 0."),
        start_time: text("24-hour \"HH:MM\", or \"\"."),
        end_time: text("24-hour \"HH:MM\", or \"\"."),
        place: text("Or \"\"."),
        note: text("What a student needs to know about it, or \"\"."),
        words: text(words),
        confirmed: z.enum(["YES", "NO"]).describe("NO if the document calls it tentative, planned or to be confirmed."),
      }),
    )
    .describe("Only things with a day and month. \"Early October\" is not a date: put it in the text it belongs to."),

  how_to_join: z
    .enum(["OPEN", "APPLICATION", "TRYOUT", "AUDITION", "INVITATION", "COURSE_BASED", "OTHER", "NOT_STATED"])
    .describe("OPEN: anyone can just come. COURSE_BASED: by taking a class."),
  can_join_any_time: z.enum(YES_NO).describe("Whether new students can join during the year."),
  join_note: text("Anything else about joining, in the document's words."),
  sign_up_link: text("A form or link for signing up. Copied exactly."),
  experience: z.enum(["NONE", "BEGINNER_FRIENDLY", "SOME_HELPFUL", "ADVANCED", "NOT_STATED"]).describe("Experience needed to join."),
  experience_note: text("Requirements such as grades, a physical or a licence, in the document's words."),
  member_count: text("Digits only, if the document says how many members there are."),
  member_limit: text("Digits only, if the document gives a maximum."),
  hours_per_week: text("Digits only, only if the document gives weekly hours."),
  seasons: z.array(z.enum(SEASONS)).describe("When it is active, only if the document says."),
  weekends: z.enum(YES_NO).describe("Whether members are needed on weekends, only if the document says."),

  service_hours: z.enum(YES_NO).describe("Whether students can earn service hours."),
  service_hours_note: text("The rest of what the document says about service hours, in its words. \"\" if it is only yes or no."),
  travel: z.enum(YES_NO).describe("Whether the club travels."),
  travel_note: text("The rest of what the document says about travel, in its words. \"\" if it is only yes or no."),
  dues: z.enum(YES_NO).describe("Whether there are dues or fees."),
  dues_note: text("Amounts, what they pay for and when they are due, in the document's words."),

  search_words: z.array(z.string()).describe("Up to 8 single words or short names from the document a student might search for: group names, abbreviations, topics."),
  not_placed: text("Useful information for students that fits none of the fields above, in the document's words. Usually \"\"."),
  unclear: z
    .array(
      z.object({
        note: text("One short sentence for the administrator about what the document says, such as \"It gives two different rooms for Monday: 204 and 207.\""),
        part: z.enum(PARTS),
      }),
    )
    .describe("Only real problems in the document that someone should look at: it contradicts itself, or something can be read two ways. Missing information is not a problem. Usually empty."),
});
export type ClubReading = z.infer<typeof clubReadingSchema>;
export type ReadMeeting = ClubReading["meetings"][number];
export type ReadDate = ClubReading["dates"][number];

/** A reading with nothing in it, to build examples and tests on. */
export function emptyReading(name: string): ClubReading {
  return {
    name, group_names: [], summary: "", what_we_do: "", typical_session: "", format: "CLUB", main_category: "MISCELLANEOUS",
    other_categories: [], individual_or_team: "BOTH", style: [], teachers: [], student_leaders: [], club_email: "", website: "",
    social_links: [], stay_in_touch: "", meetings: [], schedule_note: "", dates: [], how_to_join: "NOT_STATED",
    can_join_any_time: "NOT_STATED", join_note: "", sign_up_link: "", experience: "NOT_STATED", experience_note: "",
    member_count: "", member_limit: "", hours_per_week: "", seasons: [], weekends: "NOT_STATED", service_hours: "NOT_STATED",
    service_hours_note: "", travel: "NOT_STATED", travel_note: "", dues: "NOT_STATED", dues_note: "", search_words: [],
    not_placed: "", unclear: [],
  };
}
