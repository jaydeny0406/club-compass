// Teachers, coaches or sponsors, and student leaders: a list of people with an optional title.
// Stored as JSON ([{ "name": "Ms. Patel", "title": "Sponsor" }]); the database checks the shape
// with private.valid_people(). Everyone may also have an email.

export type Person = { name: string; title: string | null; email?: string | null };

/** What the questionnaire form holds for one person (blank strings while typing). */
export type PersonInput = { name: string; title: string; email: string };

export const PERSON_NAME_MAX = 100;
export const PERSON_TITLE_MAX = 100;
export const PERSON_EMAIL_MAX = 254;

const filled = (value: unknown) => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

/** Reads a stored list defensively: anything malformed is skipped rather than shown. */
export function parsePeople(value: unknown): Person[] {
  if (!Array.isArray(value)) return [];
  const people: Person[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const person = item as Record<string, unknown>;
    const name = filled(person.name);
    if (!name) continue;
    const email = filled(person.email);
    people.push({ name, title: filled(person.title), ...(email ? { email } : {}) });
  }
  return people;
}

/** Form rows for a stored list (blanks instead of null). */
export function toPersonInputs(value: unknown): PersonInput[] {
  return parsePeople(value).map((p) => ({ name: p.name, title: p.title ?? "", email: p.email ?? "" }));
}

/** "Ms. Patel" -> "MP", "Avery Stone" -> "AS". */
export function initials(name: string): string {
  const letters = name.replace(/\(.*?\)/g, " ").split(/\s+/).flatMap((word) => /\p{L}/u.exec(word)?.[0].toUpperCase() ?? []);
  return letters.length < 2 ? (letters[0] ?? "") : letters[0]! + letters.at(-1)!;
}

/** "Ms. Patel (Head sponsor)" */
export function formatPerson(person: Person): string {
  return person.title ? `${person.name} (${person.title})` : person.name;
}
