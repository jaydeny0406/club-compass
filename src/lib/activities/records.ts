// Plain data shapes shared by the staff editor, the preview and the student profile page, plus
// pure converters between database rows and questionnaire form values.
import type { ClubPicture } from "@/lib/pictures/address";
import type { Database } from "@/types/database";
import { STEPS } from "./questionnaire";
import type { FormValues } from "@/lib/validation/activity";
import type { ActivityEvent, Meeting } from "./schedule";
import { toPersonInputs } from "./people";

export type ProfileRow = Database["public"]["Tables"]["activity_profiles"]["Row"];

export type CategoryRef = { id: string; name: string; code: string; colorKey: string; isPrimary: boolean };

export type ActivityRecord = {
  activity: {
    id: string;
    schoolId: string;
    slug: string;
    name: string;
    activityTypeId: string;
    /** The activity format's name, e.g. "Club". */
    typeName: string;
    tags: string[];
    picture: ClubPicture | null;
    isRetired: boolean;
    updatedAt: string;
  };
  categories: CategoryRef[];
  profile: ProfileRow;
  /** Recurring meetings, ordered. */
  meetings: Meeting[];
  /** Dated events, ordered by start. */
  events: ActivityEvent[];
  year: { id: string; label: string; startDate: string; endDate: string };
};

export function primaryCategory(record: Pick<ActivityRecord, "categories">): CategoryRef | null {
  return record.categories.find((c) => c.isPrimary) ?? null;
}

/** Sorted: primary first, then by name. */
export function sortedCategories(categories: CategoryRef[]): CategoryRef[] {
  return [...categories].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.name.localeCompare(b.name));
}

/** Converts a stored activity + profile into questionnaire form values (strings and string arrays). */
export function toFormValues(record: ActivityRecord): FormValues {
  const values: FormValues = {};
  const profile = record.profile as unknown as Record<string, unknown>;

  for (const step of STEPS) {
    for (const field of step.fields) {
      if (field.target === "activity") {
        if (field.name === "name") values.name = record.activity.name;
        else if (field.name === "activity_type_id") values.activity_type_id = record.activity.activityTypeId;
        else if (field.name === "tags") values.tags = record.activity.tags.join(", ");
        continue;
      }
      if (field.target === "categories") {
        if (field.name === "primary_category_id") values.primary_category_id = primaryCategory(record)?.id ?? "";
        if (field.name === "additional_category_ids")
          values.additional_category_ids = record.categories.filter((c) => !c.isPrimary).map((c) => c.id);
        continue;
      }
      const raw = profile[field.name];
      if (field.kind === "people") values[field.name] = toPersonInputs(raw);
      else if (field.kind === "checkboxes") values[field.name] = Array.isArray(raw) ? raw.map(String) : [];
      else if (field.kind === "lines") values[field.name] = Array.isArray(raw) ? raw.join("\n") : "";
      else values[field.name] = raw === null || raw === undefined ? "" : String(raw);
    }
  }
  return values;
}
