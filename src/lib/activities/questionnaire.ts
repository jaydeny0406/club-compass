// The staff questionnaire, described as data. Steps, fields, labels and "required to publish" rules
// live here once and drive the form UI, validation, completeness and the review checklist.
// The database enforces the same required set in private.profile_missing_fields().
import {
  ANSWER_OPTIONS,
  EXPERIENCE_OPTIONS,
  FEE_OPTIONS,
  GRADE_OPTIONS,
  JOIN_TYPE_OPTIONS,
  NATURE_OPTIONS,
  SEASON_OPTIONS,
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
      { name: "description", label: "Full description", kind: "textarea", target: "profile", required: true, maxLength: 5000 },
      { name: "what_students_do", label: "What do students actually do?", kind: "textarea", target: "profile", required: true, maxLength: 3000 },
      { name: "typical_session", label: "What does a typical meeting or practice look like?", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "goals", label: "Main goals or outcomes", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "ideal_student", label: "What kind of student might enjoy this?", kind: "textarea", target: "profile", maxLength: 3000 },
      { name: "nature", label: "Overall, this activity is…", kind: "radio", target: "profile", required: true, options: NATURE_OPTIONS },
    ],
  },
  {
    number: 3,
    slug: "joining",
    title: "Joining",
    intro: "Students most often ask: can I join, and can I still join later in the year?",
    kind: "form",
    fields: [
      { name: "join_type", label: "How do students join?", kind: "radio", target: "profile", required: true, options: JOIN_TYPE_OPTIONS },
      { name: "join_type_other", label: "Describe how students join", kind: "text", target: "profile", maxLength: 200, showWhen: { field: "join_type", in: ["OTHER"] } },
      { name: "join_any_time", label: "Can new students join at any time during the year?", kind: "radio", target: "profile", options: ANSWER_OPTIONS.filter((o) => o.value !== "NOT_APPLICABLE") },
      { name: "join_after_start", label: "Can students join after the school year begins (for example, in October)?", kind: "radio", target: "profile", required: true, options: ANSWER_OPTIONS.filter((o) => o.value !== "NOT_APPLICABLE") },
      { name: "join_window_start", label: "Sign-up window opens (optional)", help: "If students can only join during certain dates.", kind: "date", target: "profile" },
      { name: "join_window_end", label: "Sign-up window closes (optional)", kind: "date", target: "profile" },
      { name: "join_window_note", label: "Anything else about when to join?", help: "Tryout, audition and application dates go in step 6 so they appear on calendars.", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "grade_levels", label: "Which grades can join?", help: "Leave all unchecked if every grade can join.", kind: "checkboxes", target: "profile", options: GRADE_OPTIONS, integerValues: true },
      { name: "experience_level", label: "Experience needed", kind: "radio", target: "profile", required: true, options: EXPERIENCE_OPTIONS },
      { name: "experience_notes", label: "Anything else about experience?", help: "What is required or recommended.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "prerequisites", label: "Other requirements", help: "Forms, physicals, commitments, etc.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "course_prerequisites", label: "Course requirements", help: "Classes students must have taken or be taking, if any.", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "max_participants", label: "Maximum number of members (if any)", kind: "number", target: "profile", min: 1, max: 10000 },
      { name: "approx_participants", label: "About how many members are there now?", kind: "number", target: "profile", min: 0, max: 10000 },
      { name: "join_steps", label: "Step-by-step: how does a student join?", kind: "textarea", target: "profile", required: true, maxLength: 3000 },
      { name: "signup_url", label: "Sign-up form or link (optional)", kind: "url", target: "profile", placeholder: "https://" },
    ],
  },
  {
    number: 4,
    slug: "time",
    title: "Time commitment",
    intro: "Students need a realistic picture of how much time this takes.",
    kind: "form",
    fields: [
      { name: "weekly_hours_min", label: "Hours per week: lightest weeks", kind: "number", target: "profile", min: 0, max: 80, decimals: 1 },
      { name: "weekly_hours_typical", label: "Hours per week: typical week", kind: "number", target: "profile", required: true, min: 0, max: 80, decimals: 1 },
      { name: "weekly_hours_max", label: "Hours per week: busiest weeks", kind: "number", target: "profile", min: 0, max: 80, decimals: 1 },
      { name: "seasons", label: "When is this activity active?", kind: "checkboxes", target: "profile", required: true, options: SEASON_OPTIONS },
      answer("outside_work", "Is there work outside of meetings?"),
      answer("weekend_commitment", "Weekend commitment?"),
      answer("evening_commitment", "Evening commitment?"),
      answer("travel_required", "Is travel required?"),
      answer("overnight_travel", "Is overnight travel possible?"),
      answer("seasonal_variation", "Does the commitment change by season?"),
      { name: "busy_periods", label: "When are the busiest periods?", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "major_events_per_year", label: "About how many games, meets, competitions or performances per year?", kind: "number", target: "profile", min: 0, max: 500 },
    ],
  },
  {
    number: 5,
    slug: "schedule",
    title: "Meeting schedule",
    intro: "Regular meetings or practices, entered as days and times so students can plan around them.",
    kind: "schedule",
    fields: [
      { name: "schedule_notes", label: "Anything else about the schedule?", help: "For example: \"Practices move to 6 AM during swim season.\" If there is no regular schedule, explain it here.", kind: "textarea", target: "profile", maxLength: 2000 },
    ],
  },
  {
    number: 6,
    slug: "events",
    title: "Events and deadlines",
    intro: "Games, meets, competitions, performances, tryouts and deadlines.",
    kind: "events",
    fields: [],
  },
  {
    number: 7,
    slug: "contact",
    title: "Leaders and contact",
    intro: "Who runs this activity and how an interested student can reach out.",
    kind: "form",
    fields: [
      { name: "sponsor_names", label: "Teacher, coach or sponsor name(s)", kind: "text", target: "profile", required: true, maxLength: 300 },
      { name: "contact_email", label: "Official school email for questions", kind: "email", target: "profile", required: true },
      { name: "student_leaders", label: "Student leaders (names and titles only)", help: "Only if your school allows it. Never include personal phone numbers or emails.", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "website_url", label: "Website", kind: "url", target: "profile", placeholder: "https://" },
      { name: "social_links", label: "Approved social media links", help: "One link per line.", kind: "lines", target: "profile", maxItems: 10 },
      { name: "question_instructions", label: "How should an interested student ask questions?", kind: "textarea", target: "profile", maxLength: 2000 },
      { name: "next_meeting_info", label: "Where should new students go for the next meeting?", kind: "textarea", target: "profile", maxLength: 1000 },
    ],
  },
  {
    number: 8,
    slug: "practical",
    title: "Costs and practical details",
    intro: "Fees, equipment and transportation can decide whether a student can participate.",
    kind: "form",
    fields: [
      { name: "has_fees", label: "Are there participation fees or dues?", kind: "radio", target: "profile", required: true, options: FEE_OPTIONS },
      { name: "fee_amount", label: "Fee amount in dollars", kind: "number", target: "profile", min: 0, max: 100000, decimals: 2, showWhen: { field: "has_fees", in: ["YES", "VARIES"] } },
      { name: "fee_notes", label: "About the fees", help: "What they cover, payment timing, waivers.", kind: "textarea", target: "profile", maxLength: 1000, showWhen: { field: "has_fees", in: ["YES", "VARIES"] } },
      { name: "additional_costs", label: "Other likely costs", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "equipment", label: "Required equipment, materials or uniform", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "transportation", label: "Transportation expectations", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "fundraising", label: "Fundraising expectations", kind: "textarea", target: "profile", maxLength: 1000 },
      { name: "practical_notes", label: "Other important notes", kind: "textarea", target: "profile", maxLength: 2000 },
    ],
  },
  {
    number: 9,
    slug: "review",
    title: "Review and publish",
    intro: "Check what's missing, preview the student page, and submit.",
    kind: "review",
    fields: [],
  },
];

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

/** Extra publish requirements that are not single fields (added by later steps). */
export type ExtraRequirement = { key: string; label: string; step: number };
