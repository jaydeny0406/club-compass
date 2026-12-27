// Shapes shared by the import's checks, server actions and screens. They match the JSON kept in
// directory_import_items (see supabase/migrations/20261223110000_directory_import.sql).
import type { Season } from "@/lib/activities/catalog";
import type { AttendanceRequirement, EventStatus, EventType, RecurrenceType, SchedulePrecision } from "@/lib/activities/schedule";
import type { ParsedValue } from "@/lib/validation/activity";

export type ImportMeeting = {
  title: string | null;
  recurrence_type: RecurrenceType;
  weekdays: number[];
  month_weeks: number[];
  start_time: string | null;
  end_time: string | null;
  start_date: string | null;
  end_date: string | null;
  season: Season | null;
  location: string | null;
  attendance_requirement: AttendanceRequirement;
  schedule_precision: SchedulePrecision;
  notes: string | null;
};

export type ImportEvent = {
  title: string;
  event_type: EventType;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  attendance_requirement: AttendanceRequirement;
  event_status: EventStatus;
  description: string | null;
  external_url: string | null;
  travel_note: string | null;
};

/** One club's page as read from the document, after every check. */
export type ImportAnswers = {
  name: string;
  activity_type_id: string;
  primary_category_id: string;
  additional_category_ids: string[];
  tags: string[];
  /** Columns of activity_profiles. */
  profile: Record<string, ParsedValue>;
  meetings: ImportMeeting[];
  events: ImportEvent[];
};

/** Someone who may get to edit the page. Only ticked people with a school address do. */
export type ImportTeacher = {
  name: string;
  title: string | null;
  email: string | null;
  include: boolean;
  /** The address we think was meant, when the document's looks misspelled. */
  suggestion?: string;
};

/** Something for the admin to look at. A club with an open "check" is not published in one click. */
export type ImportNotice = {
  id: string;
  level: "check" | "info";
  text: string;
  /** The document's own words. */
  quote?: string;
  /** Several things the note is about, each in the document's own words. */
  list?: string[];
  /** Which step of the teacher form has the answer. */
  step: number;
  /** An activity on the site that this may be about. */
  activityId?: string;
  done: boolean;
};

/** Notices the screens treat specially. */
export const NO_EDITOR_NOTICE = "no-editor";
export const SIMILAR_NOTICE = "similar";
export const INACTIVE_NOTICE = "inactive";
export const MORE_TEACHERS_NOTICE = "more-teachers";
export const NOT_ON_PAGE_NOTICE = "not-on-page";

export type LeftOutReason = "SPORT" | "LISTED_ONLY" | "OTHER" | "NOT_READ";
export type LeftOut = { name: string; reason: LeftOutReason };

export type FileKind = "PDF" | "WORD" | "SPREADSHEET" | "TEXT";
/** About 300 pages. The database allows a little more. */
export const MAX_TEXT_LENGTH = 600_000;

/** What the checks need to know about the school. */
export type SchoolFacts = {
  timeZone: string;
  /** Today at the school, "YYYY-MM-DD". */
  today: string;
  yearStart: string;
  yearEnd: string;
  staffDomains: string[];
  studentDomains: string[];
  formats: { id: string; code: string }[];
  categories: { id: string; code: string }[];
};
