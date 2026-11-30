// The staff questionnaire, described as data. Steps, fields, labels and "required to publish" rules
// live here once and drive the form UI, validation, completeness and the review checklist.
// Only the essentials are required (decision 008); the database enforces the same set in
// private.profile_missing_fields().
import {
  ANSWER_OPTIONS,
  EXPERIENCE_OPTIONS,
  GRADE_OPTIONS,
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
  | "tags";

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
  min?: number;
  max?: number;
  /** Numbers: allow one decimal place (hours) or two (money). Default: whole numbers. */
  decimals?: 0 | 1 | 2;
  options?: Option[];
  optionsFrom?: "activityTypes" | "categories";
  /** Checkbox values are stored as integers (grades). */
  integerValues?: boolean;
  /** Only show this field when another field has one of these values. */
  showWhen?: { field: string; in: string[] };
  placeholder?: string;
  /** Lines/tags limits. */
  maxItems?: number;
};

export type StepKind = "form" | "schedule" | "events" | "review";

export type StepDef = {
  number: number;
  slug: string;
  title: string;
  intro: string;
  kind: StepKind;
  fields: FieldDef[];
};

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
    title: "Name and type",
    intro: "How students will find this activity.",
    kind: "form",
    fields: [
      { name: "name", label: "Official activity name", kind: "text", target: "activity", required: true, maxLength: 120 },
      { name: "short_name", label: "Short or common name", help: "What students usually call it, if different.", kind: "text", target: "activity", maxLength: 40 },
      { name: "activity_type_id", label: "Type of activity", kind: "select", target: "activity", required: true, optionsFrom: "activityTypes" },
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
      { name: "summary", label: "One-sentence summary", help: "Shown on the activity card. Up to 200 characters.", kind: "text", target: "profile", required: true, maxLength: 200 },
      { name: "description", label: "Full description", kind: "textarea", target: "profile", maxLength: 5000 },
      { name: "what_students_do", label: "What do students actually do?", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "typical_session", label: "What does a typical meeting or practice look like?", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "natures", label: "Overall, this activity is…", help: "Choose all that apply.", kind: "checkboxes", target: "profile", options: NATURE_OPTIONS },
      { name: "team_format", label: "This activity is…", help: "Individual-based, team-based, or both.", kind: "radio", target: "profile", required: true, options: TEAM_FORMAT_OPTIONS },
    ],
  },
  {
    number: 3,
    slug: "time",
    title: "Time commitment and meeting schedule",
    intro: "When it meets and how much time it takes, so students can plan around it.",
    kind: "schedule",
    fields: [
      { name: "weekly_hours_min", label: "Hours per week: lightest weeks", kind: "number", target: "profile", min: 0, max: 80, decimals: 1 },
      { name: "weekly_hours_typical", label: "Hours per week: typical week", kind: "number", target: "profile", min: 0, max: 80, decimals: 1 },
      { name: "weekly_hours_max", label: "Hours per week: busiest weeks", kind: "number", target: "profile", min: 0, max: 80, decimals: 1 },
      { name: "seasons", label: "When is this activity active?", kind: "checkboxes", target: "profile", options: SEASON_OPTIONS },
      answer("outside_work", "Is there work outside of meetings?"),
      answer("weekend_commitment", "Weekend commitment?"),
      answer("evening_commitment", "Evening commitment?"),
      { name: "major_events_per_year", label: "About how many games, meets, competitions or performances per year?", kind: "number", target: "profile", min: 0, max: 500 },
      { name: "schedule_notes", label: "Anything else about the schedule?", help: "For example: practices move to 6 AM during swim season. If there is no regular schedule, explain it here.", kind: "textarea", target: "profile", maxLength: 2000 },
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
      { name: "sponsor_names", label: "Teacher, coach or sponsor name(s)", kind: "text", target: "profile", maxLength: 300 },
      { name: "contact_email", label: "Official school email for questions", kind: "email", target: "profile" },
      { name: "student_leaders", label: "Student leaders (names and titles only)", help: "Only if your school allows it. Never include personal phone numbers or emails.", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "website_url", label: "Website", kind: "url", target: "profile", placeholder: "https://" },
      { name: "social_links", label: "Approved social media links", help: "One link per line.", kind: "lines", target: "profile", maxItems: 10 },
      { name: "question_instructions", label: "How should an interested student ask questions?", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "next_meeting_info", label: "Where should new students go for the next meeting?", kind: "textarea", target: "profile", maxLength: 1000 },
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
      { name: "join_after_start", label: "Can students join after the school year begins (for example, in October)?", kind: "radio", target: "profile", options: ANSWER_OPTIONS.filter((o) => o.value !== "NOT_APPLICABLE") },
      { name: "join_window_start", label: "Sign-up window opens (optional)", help: "If students can only join during certain dates.", kind: "date", target: "profile" },
      { name: "join_window_end", label: "Sign-up window closes (optional)", kind: "date", target: "profile" },
      { name: "join_window_note", label: "Anything else about when to join?", help: "Add tryout, audition and application dates in step 4 (Events) so they appear on calendars.", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "grade_levels", label: "Which grades can join?", help: "Leave all unchecked if every grade can join.", kind: "checkboxes", target: "profile", options: GRADE_OPTIONS, integerValues: true },
      { name: "experience_level", label: "Experience needed", kind: "radio", target: "profile", options: EXPERIENCE_OPTIONS },
      { name: "experience_notes", label: "Anything else about experience?", help: "What is required or recommended.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "prerequisites", label: "Other requirements", help: "Forms, physicals, commitments, etc.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "course_prerequisites", label: "Course requirements", help: "Classes students must have taken or be taking, if any.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "max_participants", label: "Maximum number of members (if any)", kind: "number", target: "profile", min: 1, max: 10000 },
      { name: "approx_participants", label: "About how many members are there now?", kind: "number", target: "profile", min: 0, max: 10000 },
      { name: "join_steps", label: "Step-by-step: how does a student join?", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "signup_url", label: "Sign-up form or link (optional)", kind: "url", target: "profile", placeholder: "https://" },
    ],
  },
  {
    number: 7,
    slug: "review",
    title: "Review and publish",
    intro: "Preview the student page and submit. Only the name, type, main category, summary, individual-or-team and a meeting schedule are required; everything else helps students decide.",
    kind: "review",
    fields: [],
  },
];

/** Label for the schedule requirement (a meeting time or schedule notes), shown when missing. */
export const MEETING_SCHEDULE_LABEL = "Meeting schedule (add a meeting time, or describe the schedule in the notes)";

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

