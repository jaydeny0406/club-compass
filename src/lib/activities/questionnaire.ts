// The staff questionnaire, described as data. Steps, fields, labels and "required to publish" rules
// live here once and drive the form UI, validation, completeness and the review checklist.
// Only the essentials are required (decision 008); the database enforces the same set in
// private.profile_missing_fields().
import {
  ANSWER_OPTIONS,
  EXPERIENCE_OPTIONS,
  JOIN_TYPE_OPTIONS,
  NATURE_OPTIONS,
  SEASON_OPTIONS,
  TEAM_FORMAT_OPTIONS,
  type Option,
} from "./catalog";

export type FieldKind =
  | "text"
  | "textarea"
  | "email"
  | "url"
  | "number"
  | "date"
  | "radio"
  | "select"
  | "checkboxes"
  | "lines"
  | "tags"
  | "people";

export type FieldTarget = "activity" | "profile" | "categories";

export type FieldDef = {
  name: string;
  label: string;
  help?: string;
  kind: FieldKind;
  target: FieldTarget;
  /** Required before the profile can be submitted or published. */
  required?: boolean;
  /** Key used by the database's missing-fields check, when different from `name`. */
  missingKey?: string;
  maxLength?: number;
  /** Text: word limit (whitespace-separated), also checked by the database for the summary. */
  maxWords?: number;
  min?: number;
  max?: number;
  /** Numbers: allow one decimal place (hours) or two (money). Default: whole numbers. */
  decimals?: 0 | 1 | 2;
  options?: Option[];
  optionsFrom?: "activityTypes" | "categories";
  /** Only show this field when another field has one of these values. */
  showWhen?: { field: string; in: string[] };
  placeholder?: string;
  /** Lines/tags/people limits. */
  maxItems?: number;
  /** People: who one box describes ("teacher, coach or sponsor"), an example title, and whether a
   *  box also has an email (teachers only, never student leaders). */
  person?: { noun: string; titleExample: string; email?: boolean };
};

export type StepKind = "form" | "schedule" | "events" | "review";

export type StepDef = {
  number: number;
  slug: string;
  title: string;
  intro: string;
  kind: StepKind;
  /** Required questions come first in every step (decision 011). */
  fields: FieldDef[];
};

/** The summary is shown on cards and at the top of the activity page. Mirrors the database check. */
export const SUMMARY_MAX_WORDS = 200;

const answer = (name: string, label: string, help?: string): FieldDef => ({
  name,
  label,
  help,
  kind: "radio",
  target: "profile",
  options: ANSWER_OPTIONS,
});

export const STEPS: StepDef[] = [
  {
    number: 1,
    slug: "identity",
    title: "Name and format",
    intro: "How students will find this activity.",
    kind: "form",
    fields: [
      { name: "name", label: "Official activity name", kind: "text", target: "activity", required: true, maxLength: 120 },
      { name: "activity_type_id", label: "Activity format", help: "What kind of group this is, for example a club or a competition team.", kind: "select", target: "activity", required: true, optionsFrom: "activityTypes" },
      { name: "primary_category_id", label: "Main category", help: "Used for color coding and browsing.", kind: "select", target: "categories", required: true, missingKey: "primary_category", optionsFrom: "categories" },
      { name: "additional_category_ids", label: "Other categories (optional)", help: "Pick up to 6.", kind: "checkboxes", target: "categories", optionsFrom: "categories", maxItems: 6 },
      { name: "tags", label: "Keywords", help: "Separate with commas, for example: robots, coding, engineering.", kind: "tags", target: "activity", maxItems: 20, maxLength: 30 },
    ],
  },
  {
    number: 2,
    slug: "about",
    title: "What it is",
    intro: "Help a student who has never heard of this activity understand it.",
    kind: "form",
    fields: [
      { name: "summary", label: "Summary", help: "What the activity is and what students do. Shown on the activity card and at the top of the activity page. Up to 200 words.", kind: "textarea", target: "profile", required: true, maxWords: SUMMARY_MAX_WORDS, maxLength: 2500 },
      { name: "team_format", label: "This activity is…", help: "Individual-based, team-based, or both.", kind: "radio", target: "profile", required: true, options: TEAM_FORMAT_OPTIONS },
      { name: "what_we_do", label: "What does the group do during the year?", help: "Projects, traditions, trips, fundraisers, competitions. One per line works well.", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "typical_session", label: "What does a typical meeting or practice look like?", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "natures", label: "Overall, this activity is…", help: "Choose all that apply.", kind: "checkboxes", target: "profile", options: NATURE_OPTIONS },
    ],
  },
  {
    number: 3,
    slug: "time",
    title: "Time commitment and meeting schedule",
    intro: "When it meets and how much time it takes, so students can plan around it.",
    kind: "schedule",
    fields: [
      // Part of the required meeting schedule (a meeting time or these notes), so it comes first.
      { name: "schedule_notes", label: "Anything else about the schedule?", help: "If there is no regular schedule, explain it here instead of adding a meeting time.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "weekly_hours_typical", label: "Hours per week: typical week", kind: "number", target: "profile", min: 0, max: 80, decimals: 1 },
      { name: "weekly_hours_max", label: "Hours per week: busiest weeks", kind: "number", target: "profile", min: 0, max: 80, decimals: 1 },
      { name: "seasons", label: "When is this activity active?", kind: "checkboxes", target: "profile", options: SEASON_OPTIONS },
      answer("weekend_commitment", "Weekend commitment?"),
      { name: "major_events_per_year", label: "About how many games, meets, competitions or performances per year?", kind: "number", target: "profile", min: 0, max: 500 },
    ],
  },
  {
    number: 4,
    slug: "events",
    title: "Events",
    intro: "Games, meets, competitions, performances, tryouts and other dated events.",
    kind: "events",
    fields: [],
  },
  {
    number: 5,
    slug: "contact",
    title: "Leaders and contact",
    intro: "Who runs this activity and how an interested student can reach out.",
    kind: "form",
    fields: [
      {
        name: "sponsors",
        label: "Teachers, coaches or sponsors",
        help: "One box per person. The title and email are optional. Students see them on the activity page.",
        kind: "people",
        target: "profile",
        maxItems: 10,
        person: { noun: "teacher, coach or sponsor", titleExample: "Head sponsor", email: true },
      },
      { name: "contact_email", label: "Official school email for questions", kind: "email", target: "profile" },
      {
        name: "student_leaders",
        label: "Student leaders",
        help: "Only if your school allows it. Names and titles only: never personal phone numbers or emails.",
        kind: "people",
        target: "profile",
        maxItems: 20,
        person: { noun: "student leader", titleExample: "President" },
      },
      { name: "website_url", label: "Website", kind: "url", target: "profile", placeholder: "https://" },
      { name: "social_links", label: "Approved social media links", help: "One link per line.", kind: "lines", target: "profile", maxItems: 10 },
      { name: "next_meeting_info", label: "Where should new students go for the next meeting?", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "stay_in_touch", label: "How do members stay in touch?", help: "For example a Google Classroom code, Remind, or where announcements are posted.", kind: "textarea", target: "profile", maxLength: 1000 },
    ],
  },
  {
    number: 6,
    slug: "joining",
    title: "Joining",
    intro: "Students most often ask: can I join, and can I still join later in the year?",
    kind: "form",
    fields: [
      { name: "join_type", label: "How do students join?", kind: "radio", target: "profile", options: JOIN_TYPE_OPTIONS },
      { name: "join_type_other", label: "Describe how students join", kind: "text", target: "profile", maxLength: 200, showWhen: { field: "join_type", in: ["OTHER"] } },
      { name: "join_any_time", label: "Can new students join at any time during the year?", kind: "radio", target: "profile", options: ANSWER_OPTIONS.filter((o) => o.value !== "NOT_APPLICABLE") },
      { name: "join_window_end", label: "Sign-up deadline (optional)", help: "The last day students can sign up, if there is one.", kind: "date", target: "profile" },
      { name: "join_window_note", label: "Anything else about when to join?", help: "Add tryout, audition and application dates in step 4 (Events) so they appear on calendars.", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "experience_level", label: "Experience needed", kind: "radio", target: "profile", options: EXPERIENCE_OPTIONS },
      { name: "experience_notes", label: "Anything else about experience?", help: "What is required or recommended.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "max_participants", label: "Maximum number of members (if any)", kind: "number", target: "profile", min: 1, max: 10000 },
      { name: "approx_participants", label: "About how many members are there now?", kind: "number", target: "profile", min: 0, max: 10000 },
      { name: "signup_url", label: "Sign-up form or link (optional)", kind: "url", target: "profile", placeholder: "https://" },
    ],
  },
  {
    number: 7,
    slug: "extras",
    title: "Good to know",
    intro: "Service hours, travel and costs. All optional: anything you leave empty isn't shown to students.",
    kind: "form",
    fields: [
      answer("service_hours", "Can students earn service hours?"),
      { name: "service_hours_notes", label: "Anything else about service hours?", kind: "textarea", target: "profile", maxLength: 2000 },
      answer("travel", "Does the group travel?"),
      { name: "travel_notes", label: "Anything else about travel?", help: "Where, how often, and whether trips are overnight.", kind: "textarea", target: "profile", maxLength: 2000 },
      answer("dues", "Are there dues or fees?"),
      { name: "dues_notes", label: "Anything else about dues or fees?", help: "How much, what for, and who to ask about help paying.", kind: "textarea", target: "profile", maxLength: 2000 },
    ],
  },
  {
    number: 8,
    slug: "review",
    title: "Review and publish",
    intro: "Preview the student page and submit. Only the name, format, main category, summary, individual-or-team and a meeting schedule are required; everything else helps students decide.",
    kind: "review",
    fields: [],
  },
];

/** Label for the schedule requirement (a meeting time or schedule notes), shown when missing. */
export const MEETING_SCHEDULE_LABEL = "Meeting schedule (add a meeting time, or describe the schedule in the notes)";

/** The last step: what's missing, and the publish buttons. */
export const REVIEW_STEP = STEPS[STEPS.length - 1]!.number;

export const ALL_FIELDS: FieldDef[] = STEPS.flatMap((s) => s.fields);

export function getStep(number: number): StepDef | undefined {
  return STEPS.find((s) => s.number === number);
}

export function fieldByMissingKey(key: string): { field: FieldDef; step: StepDef } | undefined {
  for (const step of STEPS) {
    const field = step.fields.find((f) => (f.missingKey ?? f.name) === key);
    if (field) return { field, step };
  }
  return undefined;
}

