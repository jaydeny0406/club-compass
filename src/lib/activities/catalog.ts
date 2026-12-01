import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type ProfileStatus = Enums["profile_status"];
export type JoinType = Enums["join_type"];
export type Answer = Enums["answer"];
export type ActivityNature = Enums["activity_nature"];
export type ExperienceLevel = Enums["experience_level"];
export type Season = Enums["season"];
export type TeamFormat = Enums["team_format"];

export type Option<T extends string = string> = { value: T; label: string; description?: string };

export const STATUS_LABEL: Record<ProfileStatus, string> = {
  SETUP: "Not started",
  STAFF_ASSIGNED: "Staff assigned",
  INVITED: "Invited",
  DRAFT: "Draft",
  SUBMITTED: "Waiting for review",
  NEEDS_REVISION: "Needs changes",
  APPROVED: "Approved",
  PUBLISHED: "Published",
  INACTIVE: "Inactive",
};

// Matches the staff "My Activities" groups: drafts amber, waiting for review blue, published green.
export const STATUS_TONE: Record<ProfileStatus, "neutral" | "info" | "warning" | "success" | "danger"> = {
  SETUP: "neutral",
  STAFF_ASSIGNED: "neutral",
  INVITED: "neutral",
  DRAFT: "warning",
  SUBMITTED: "info",
  NEEDS_REVISION: "danger",
  APPROVED: "info",
  PUBLISHED: "success",
  INACTIVE: "neutral",
};

export const JOIN_TYPE_OPTIONS: Option<JoinType>[] = [
  { value: "OPEN", label: "Open to anyone", description: "Students can just join." },
  { value: "APPLICATION", label: "Application", description: "Students apply and are selected." },
  { value: "TRYOUT", label: "Tryout", description: "Students try out and are selected." },
  { value: "AUDITION", label: "Audition", description: "Students audition and are selected." },
  { value: "INVITATION", label: "Invitation or nomination", description: "A teacher or the group invites students." },
  { value: "COURSE_BASED", label: "Part of a class", description: "Students join by enrolling in a course." },
  { value: "OTHER", label: "Other", description: "Explain below." },
];

export const ANSWER_OPTIONS: Option<Answer>[] = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
  { value: "VARIES", label: "It varies" },
  { value: "NOT_APPLICABLE", label: "Not applicable" },
];

export const NATURE_OPTIONS: Option<ActivityNature>[] = [
  { value: "COMPETITIVE", label: "Competitive" },
  { value: "RECREATIONAL", label: "Recreational / for fun" },
  { value: "SERVICE", label: "Service-oriented" },
  { value: "CREATIVE", label: "Creative" },
  { value: "ACADEMIC", label: "Academic" },
  { value: "MIXED", label: "A mix" },
];

export const TEAM_FORMAT_OPTIONS: Option<TeamFormat>[] = [
  { value: "INDIVIDUAL", label: "Individual-based", description: "Students take part or compete on their own." },
  { value: "TEAM", label: "Team-based", description: "Students work or compete as a team." },
  { value: "BOTH", label: "Both", description: "A mix of individual and team work, e.g. individual events that score for the team." },
];

export const EXPERIENCE_OPTIONS: Option<ExperienceLevel>[] = [
  { value: "NONE", label: "No experience needed" },
  { value: "BEGINNER_FRIENDLY", label: "Beginner friendly", description: "Beginners are welcome and taught the basics." },
  { value: "SOME_HELPFUL", label: "Some experience helpful" },
  { value: "ADVANCED", label: "Advanced", description: "Students should already have strong experience." },
];

export const SEASON_OPTIONS: Option<Season>[] = [
  { value: "FALL", label: "Fall" },
  { value: "WINTER", label: "Winter" },
  { value: "SPRING", label: "Spring" },
  { value: "SUMMER", label: "Summer" },
  { value: "YEAR_ROUND", label: "Year-round" },
];

export function labelFor<T extends string>(options: Option<T>[], value: T | null | undefined): string | null {
  if (!value) return null;
  return options.find((o) => o.value === value)?.label ?? null;
}

export function isBeginnerFriendly(level: ExperienceLevel | null | undefined): boolean {
  return level === "NONE" || level === "BEGINNER_FRIENDLY";
}

/** Category color keys map to design tokens in globals.css. Always shown with the category name. */
export const CATEGORY_COLOR_KEYS = [
  "stem", "business", "arts", "music", "writing", "service", "culture", "civics",
  "health", "athletics", "recreation", "academic", "other",
] as const;
export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number];

const CATEGORY_CLASSES: Record<CategoryColorKey, string> = {
  stem: "bg-cat-stem-soft text-cat-stem border-cat-stem/30",
  business: "bg-cat-business-soft text-cat-business border-cat-business/30",
  arts: "bg-cat-arts-soft text-cat-arts border-cat-arts/30",
  music: "bg-cat-music-soft text-cat-music border-cat-music/30",
  writing: "bg-cat-writing-soft text-cat-writing border-cat-writing/30",
  service: "bg-cat-service-soft text-cat-service border-cat-service/30",
  culture: "bg-cat-culture-soft text-cat-culture border-cat-culture/30",
  civics: "bg-cat-civics-soft text-cat-civics border-cat-civics/30",
  health: "bg-cat-health-soft text-cat-health border-cat-health/30",
  athletics: "bg-cat-athletics-soft text-cat-athletics border-cat-athletics/30",
  recreation: "bg-cat-recreation-soft text-cat-recreation border-cat-recreation/30",
  academic: "bg-cat-academic-soft text-cat-academic border-cat-academic/30",
  other: "bg-cat-other-soft text-cat-other border-cat-other/30",
};

export function categoryClasses(colorKey: string): string {
  return CATEGORY_CLASSES[(CATEGORY_COLOR_KEYS as readonly string[]).includes(colorKey) ? (colorKey as CategoryColorKey) : "other"];
}

// Every category color is dark enough for white text (WCAG AA contrast).
const CATEGORY_HEADER: Record<CategoryColorKey, string> = {
  stem: "bg-cat-stem",
  business: "bg-cat-business",
  arts: "bg-cat-arts",
  music: "bg-cat-music",
  writing: "bg-cat-writing",
  service: "bg-cat-service",
  culture: "bg-cat-culture",
  civics: "bg-cat-civics",
  health: "bg-cat-health",
  athletics: "bg-cat-athletics",
  recreation: "bg-cat-recreation",
  academic: "bg-cat-academic",
  other: "bg-cat-other",
};

/** Solid header color for activity cards, always shown with the category name in white text. */
export function categoryHeaderClass(colorKey: string): string {
  return CATEGORY_HEADER[(CATEGORY_COLOR_KEYS as readonly string[]).includes(colorKey) ? (colorKey as CategoryColorKey) : "other"];
}
