// Whether anybody has looked at a page since its answers were copied from somewhere else.
import type { ProfileRow } from "./records";

export type Unchecked = "LAST_YEAR" | "DOCUMENT";

type Dates = Pick<ProfileRow, "carried_over_at" | "imported_at" | "last_verified_at">;

/** Where the answers came from, last school year or the school's document, until someone confirms them. */
export function uncheckedSource(profile: Dates | undefined): Unchecked | null {
  if (!profile) return null;
  const { carried_over_at, imported_at, last_verified_at } = profile;
  if (carried_over_at && !last_verified_at) return "LAST_YEAR";
  if (imported_at && (!last_verified_at || Date.parse(last_verified_at) <= Date.parse(imported_at))) return "DOCUMENT";
  return null;
}

/** What students read on a page that is still last year's. */
export const lastYearNote = (yearLabel: string) => ({
  title: `Not checked yet for ${yearLabel}`,
  text: "This is last school year’s information, so days and times may change.",
});
