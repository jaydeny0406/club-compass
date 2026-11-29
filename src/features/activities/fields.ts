export type FieldKind = "text" | "textarea" | "type" | "category" | "categories" | "tags" | "boolean" | "url" | "email" | "links" | "select" | "multi" | "choice" | "integer" | "number" | "date";
export type ActivityField = {key:string;label:string;step:number;kind:FieldKind;options?:string[];required?:boolean};
export const steps = ["Identity", "Purpose", "Joining", "Commitment", "Schedule", "Events", "Contact", "Practical details", "Review"];
export const choices = ["YES", "NO", "VARIES", "NOT_APPLICABLE"];
export const fields: ActivityField[] = [
  {key:"join_window_start",label:"Joining window opens",step:2,kind:"date"},
  {key:"join_window_end",label:"Joining window closes (inclusive)",step:2,kind:"date"},
  {key:"join_deadline",label:"Final joining deadline (inclusive)",step:2,kind:"date"},
  {
    "key": "official_name",
    "label": "Official activity name",
    "step": 0,
    "kind": "text",
    "required": true
  },
  {
    "key": "short_name",
    "label": "Short or common name",
    "step": 0,
    "kind": "text"
  },
  {
    "key": "activity_type_id",
    "label": "Activity type",
    "step": 0,
    "kind": "type",
    "required": true
  },
  {
    "key": "primary_category_id",
    "label": "Primary category",
    "step": 0,
    "kind": "category",
    "required": true
  },
  {
    "key": "category_ids",
    "label": "Additional categories",
    "step": 0,
    "kind": "categories"
  },
  {
    "key": "tags",
    "label": "Tags / keywords",
    "step": 0,
    "kind": "tags"
  },
  {
    "key": "is_active",
    "label": "Activity is active",
    "step": 0,
    "kind": "boolean"
  },
  {
    "key": "image_url",
    "label": "Approved image or logo URL",
    "step": 0,
    "kind": "url"
  },
  {
    "key": "short_description",
    "label": "One-sentence summary",
    "step": 1,
    "kind": "text",
    "required": true
  },
  {
    "key": "full_description",
    "label": "Full description",
    "step": 1,
    "kind": "textarea",
    "required": true
  },
  {
    "key": "student_actions",
    "label": "What do students actually do?",
    "step": 1,
    "kind": "textarea",
    "required": true
  },
  {
    "key": "typical_session",
    "label": "What is a typical meeting like?",
    "step": 1,
    "kind": "textarea"
  },
  {
    "key": "goals",
    "label": "Goals and outcomes",
    "step": 1,
    "kind": "textarea"
  },
  {
    "key": "student_fit",
    "label": "Who might enjoy this activity?",
    "step": 1,
    "kind": "textarea"
  },
  {
    "key": "orientations",
    "label": "Activity focus",
    "step": 1,
    "kind": "multi",
    "options": [
      "ACADEMIC",
      "CREATIVE",
      "SERVICE",
      "RECREATIONAL",
      "COMPETITIVE",
      "MIXED"
    ]
  },
  {
    "key": "join_method",
    "label": "How students join",
    "step": 2,
    "kind": "select",
    "options": [
      "OPEN",
      "APPLICATION",
      "TRYOUT",
      "AUDITION",
      "INVITATION",
      "COURSE_BASED",
      "OTHER"
    ],
    "required": true
  },
  {
    "key": "rolling_join",
    "label": "Can students join at any time?",
    "step": 2,
    "kind": "choice"
  },
  {
    "key": "late_join_allowed",
    "label": "Can students join after the year begins?",
    "step": 2,
    "kind": "choice"
  },
  {
    "key": "october_join_allowed",
    "label": "Can students join in October?",
    "step": 2,
    "kind": "choice"
  },
  {
    "key": "beginner_friendly",
    "label": "Is this beginner friendly?",
    "step": 2,
    "kind": "choice"
  },
  {
    "key": "grade_levels",
    "label": "Eligible grades",
    "step": 2,
    "kind": "multi",
    "options": [
      "9",
      "10",
      "11",
      "12"
    ]
  },
  {
    "key": "prerequisites",
    "label": "Prerequisites",
    "step": 2,
    "kind": "textarea"
  },
  {
    "key": "course_prerequisites",
    "label": "Course prerequisites",
    "step": 2,
    "kind": "textarea"
  },
  {
    "key": "experience_required",
    "label": "Required experience",
    "step": 2,
    "kind": "textarea",
    "required": true
  },
  {
    "key": "experience_recommended",
    "label": "Recommended experience",
    "step": 2,
    "kind": "textarea"
  },
  {
    "key": "joining_instructions",
    "label": "Steps to join",
    "step": 2,
    "kind": "textarea",
    "required": true
  },
  {
    "key": "capacity",
    "label": "Maximum participants",
    "step": 2,
    "kind": "integer"
  },
  {
    "key": "current_count",
    "label": "Approximate current participants",
    "step": 2,
    "kind": "integer"
  },
  {
    "key": "signup_url",
    "label": "Approved signup URL",
    "step": 2,
    "kind": "url"
  },
  {
    "key": "commitment_precision",
    "label": "Time commitment",
    "step": 3,
    "kind": "select",
    "options": [
      "KNOWN",
      "VARIES"
    ],
    "required": true
  },
  {
    "key": "weekly_hours_min",
    "label": "Minimum weekly hours",
    "step": 3,
    "kind": "number"
  },
  {
    "key": "weekly_hours_typical",
    "label": "Typical weekly hours",
    "step": 3,
    "kind": "number"
  },
  {
    "key": "weekly_hours_max",
    "label": "Maximum weekly hours",
    "step": 3,
    "kind": "number"
  },
  {
    "key": "outside_work",
    "label": "Work outside meetings?",
    "step": 3,
    "kind": "choice"
  },
  {
    "key": "weekend",
    "label": "Weekend commitment?",
    "step": 3,
    "kind": "choice"
  },
  {
    "key": "evening",
    "label": "Evening commitment?",
    "step": 3,
    "kind": "choice"
  },
  {
    "key": "travel",
    "label": "Travel required?",
    "step": 3,
    "kind": "choice"
  },
  {
    "key": "overnight",
    "label": "Overnight travel possible?",
    "step": 3,
    "kind": "choice"
  },
  {
    "key": "seasonal_changes",
    "label": "Does commitment change by season?",
    "step": 3,
    "kind": "choice"
  },
  {
    "key": "busy_period_notes",
    "label": "Explain variable commitment / busy periods",
    "step": 3,
    "kind": "textarea"
  },
  {
    "key": "major_events_per_year",
    "label": "Major events per year",
    "step": 3,
    "kind": "integer"
  },
  {
    "key": "schedule_precision",
    "label": "How predictable is the schedule?",
    "step": 4,
    "kind": "select",
    "options": [
      "EXACT",
      "APPROXIMATE",
      "VARIES"
    ],
    "required": true
  },
  {
    "key": "schedule_notes",
    "label": "Schedule explanation / where to confirm",
    "step": 4,
    "kind": "textarea"
  },
  {
    "key": "official_contact_name",
    "label": "Teacher, coach or sponsor name(s)",
    "step": 6,
    "kind": "textarea",
    "required": true
  },
  {
    "key": "official_contact_email",
    "label": "Official school contact email",
    "step": 6,
    "kind": "email"
  },
  {
    "key": "contact_method",
    "label": "Other official contact method",
    "step": 6,
    "kind": "textarea"
  },
  {
    "key": "student_leaders",
    "label": "Approved student leaders and titles",
    "step": 6,
    "kind": "textarea"
  },
  {
    "key": "questions_instructions",
    "label": "How should students ask questions?",
    "step": 6,
    "kind": "textarea"
  },
  {
    "key": "next_meeting_instructions",
    "label": "Where should students go for the next meeting?",
    "step": 6,
    "kind": "textarea"
  },
  {
    "key": "website_url",
    "label": "Activity website",
    "step": 6,
    "kind": "url"
  },
  {
    "key": "social_links",
    "label": "Approved social media URLs",
    "step": 6,
    "kind": "links"
  },
  {
    "key": "cost_precision",
    "label": "Costs",
    "step": 7,
    "kind": "select",
    "options": [
      "KNOWN",
      "VARIES",
      "NOT_APPLICABLE"
    ]
  },
  {
    "key": "dues_amount",
    "label": "Participation fee / dues",
    "step": 7,
    "kind": "number"
  },
  {
    "key": "additional_cost_amount",
    "label": "Estimated additional costs",
    "step": 7,
    "kind": "number"
  },
  {
    "key": "currency",
    "label": "Currency",
    "step": 7,
    "kind": "select",
    "options": [
      "USD",
      "CAD",
      "GBP",
      "EUR",
      "OTHER"
    ]
  },
  {
    "key": "cost_notes",
    "label": "Cost details",
    "step": 7,
    "kind": "textarea"
  },
  {
    "key": "equipment",
    "label": "Equipment, materials or uniform",
    "step": 7,
    "kind": "textarea"
  },
  {
    "key": "transport_expectations",
    "label": "Transportation expectations",
    "step": 7,
    "kind": "textarea"
  },
  {
    "key": "fundraising_expectations",
    "label": "Fundraising expectations",
    "step": 7,
    "kind": "textarea"
  },
  {
    "key": "other_notes",
    "label": "Other practical details",
    "step": 7,
    "kind": "textarea"
  }
];
export const readable = (value:string) => value.toLowerCase().replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
