// Teachers, coaches or sponsors, and student leaders: a list of people with an optional title.
// Stored as JSON ([{ "name": "Ms. Patel", "title": "Sponsor" }]); the database checks the shape
// with private.valid_people().

export type Person = { name: string; title: string | null };

/** What the questionnaire form holds for one person (blank strings while typing). */
export type PersonInput = { name: string; title: string };

export const PERSON_NAME_MAX = 100;
export const PERSON_TITLE_MAX = 100;

/** Reads a stored list defensively: anything malformed is skipped rather than shown. */
export function parsePeople(value: unknown): Person[] {
  if (!Array.isArray(value)) return [];
  const people: Person[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { name, title } = item as Record<string, unknown>;
    if (typeof name !== "string" || name.trim() === "") continue;
    people.push({ name: name.trim(), title: typeof title === "string" && title.trim() !== "" ? title.trim() : null });
  }
  return people;
}

/** Form rows for a stored list (blank title instead of null). */
export function toPersonInputs(value: unknown): PersonInput[] {
  return parsePeople(value).map((p) => ({ name: p.name, title: p.title ?? "" }));
}

/** "Ms. Patel (Head sponsor)" */
export function formatPerson(person: Person): string {
  return person.title ? `${person.name} (${person.title})` : person.name;
}
