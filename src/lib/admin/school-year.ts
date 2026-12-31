// The name and the dates of a school year. The database has the same rules (start_school_year).
import { addDays } from "@/lib/dates/zoned";

/** "2027-2028", or "2027" when it begins and ends in the same calendar year. */
export function schoolYearName(firstDay: string, lastDay: string): string {
  const [from, to] = [firstDay.slice(0, 4), lastDay.slice(0, 4)];
  return from === to ? from : `${from}-${to}`;
}

/** The same day of the week a year later: a first guess, until the administrator enters the real date. */
export const oneYearLater = (date: string): string => addDays(date, 52 * 7);
