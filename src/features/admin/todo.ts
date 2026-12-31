// What needs an administrator's attention, in the order to look at it.
import type { ActivitySummary } from "@/features/activities/queries";
import type { IconName } from "@/components/ui/icon";
import { adminFilterHref, findAdminFilter } from "./activity-filters";

type Situation = {
  schoolSlug: string;
  /** Without the clubs of an import that isn't finished. */
  clubs: Pick<ActivitySummary, "status" | "maintainers" | "waitingEditors" | "unchecked">[];
  year: { label: string; endDate: string } | null;
  /** "YYYY-MM-DD" at the school. */
  today: string;
  unfinishedImport: { id: string; fileName: string } | null;
  hasSchoolHours: boolean;
};

/** `count` is null for something that is there only once, and then `icon` is in its place. */
export type Todo = { key: string; count: number | null; icon: IconName; text: string; action: string; href: string };

export function countWaitingTeachers(clubs: Situation["clubs"]): number {
  return new Set(clubs.flatMap((club) => club.waitingEditors.map((teacher) => teacher.email))).size;
}

export function adminTodos({ schoolSlug, clubs, year, today, unfinishedImport, hasSchoolHours }: Situation): Todo[] {
  const admin = `/s/${schoolSlug}/admin`;
  const inGroup = (key: string) => clubs.filter(findAdminFilter(key).matches).length;
  const [review, unassigned, unchecked] = [inGroup("review"), inGroup("unassigned"), inGroup("unchecked")];
  const waiting = countWaitingTeachers(clubs);
  const clubsWord = (n: number) => (n === 1 ? "club" : "clubs");

  const yearTodo = { key: "year", count: null, icon: "calendar" as const, href: `${admin}/school-year` };
  const todos: (Todo | false)[] = [
    !year && { ...yearTodo, text: "Your school year isn’t entered yet", action: "Enter" },
    year !== null && today > year.endDate && { ...yearTodo, text: `The school year ${year.label} is over`, action: "Start the next one" },
    review > 0 && { key: "review", count: review, icon: "check", text: `${clubsWord(review)} waiting for review`, action: "Review", href: adminFilterHref(schoolSlug, "review") },
    unfinishedImport !== null && {
      key: "import", count: null, icon: "download", text: `“${unfinishedImport.fileName}” isn’t fully imported yet`, action: "Continue", href: `${admin}/import/${unfinishedImport.id}`,
    },
    unassigned > 0 && { key: "unassigned", count: unassigned, icon: "team", text: `${clubsWord(unassigned)} without a teacher`, action: "Assign", href: adminFilterHref(schoolSlug, "unassigned") },
    waiting > 0 && { key: "waiting", count: waiting, icon: "mail", text: `${waiting === 1 ? "teacher" : "teachers"} not signed in yet`, action: "Invite", href: `${admin}/people?show=waiting` },
    unchecked > 0 && { key: "unchecked", count: unchecked, icon: "clock", text: `${clubsWord(unchecked)} not checked this year`, action: "Remind", href: adminFilterHref(schoolSlug, "unchecked") },
    !hasSchoolHours && { key: "hours", count: null, icon: "clock", text: "The school’s hours aren’t entered yet, so calendars don’t show school", action: "Enter", href: `${admin}/school-hours` },
  ];
  return todos.filter((todo) => todo !== false);
}
