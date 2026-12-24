// Decides where a club's answers go: a new page, or one that is already on the site.
import type { ProfileStatus } from "@/lib/activities/catalog";
import { isStaffAddress } from "./check-people";
import { findExisting } from "./match";
import { updateEditorNotice, type TeacherList } from "./teachers";
import { INACTIVE_NOTICE, MORE_TEACHERS_NOTICE, SIMILAR_NOTICE, type ImportNotice, type SchoolFacts } from "./types";

export type SiteActivity = {
  id: string;
  name: string;
  status: ProfileStatus;
  /** Teachers who can edit it already, or will at their first sign-in. */
  editorEmails: string[];
};

/** A page students can see is the likelier match than a forgotten draft or one that was taken down. */
const preference = (a: SiteActivity) => (a.status === "PUBLISHED" ? 0 : a.status === "INACTIVE" ? 2 : 1);

export function placeClub<T extends TeacherList & { answers: { name: string } }>(
  club: T,
  site: SiteActivity[],
  /** Pages that another club in the same document was matched with. */
  taken: ReadonlySet<string>,
): T & { activityId: string | null } {
  const found = findExisting(club.answers.name, [...site].sort((a, b) => preference(a) - preference(b)));
  if (!found) return { ...club, activityId: null };
  const { activity, match } = found;
  if (match === "same" && !taken.has(activity.id)) return { ...club, ...joinExisting(club, activity), activityId: activity.id };
  const ask: ImportNotice = {
    id: SIMILAR_NOTICE,
    level: "check",
    text: `This looks like “${activity.name}”, which is already on the site. Is it the same club?`,
    step: 1,
    activityId: activity.id,
    done: false,
  };
  return { ...club, notices: [ask, ...club.notices], activityId: null };
}

const isEmailNotice = (n: ImportNotice) => n.id.startsWith("email:");

/** The club is already on the site: its teachers stay, and new ones wait for the admin's tick. */
export function joinExisting(list: TeacherList, activity: SiteActivity): TeacherList {
  const hasEditors = activity.editorEmails.length > 0;
  const isEditor = (email: string | null) => email !== null && activity.editorEmails.includes(email);
  const more = hasEditors ? list.teachers.filter((t) => t.include && !isEditor(t.email)) : [];
  const teachers = more.length > 0 ? list.teachers.map((t) => (more.includes(t) ? { ...t, include: false } : t)) : list.teachers;

  // A misspelled email only has to be sorted out when nobody else can edit the page.
  const notices = list.notices
    .filter((n) => n.id !== SIMILAR_NOTICE)
    .map((n) => (hasEditors && isEmailNotice(n) ? { ...n, level: "info" as const } : n));
  if (more.length > 0) {
    notices.push({
      id: MORE_TEACHERS_NOTICE,
      level: "info",
      text: `The document also lists ${more.map((t) => t.name || t.email).join(", ")}, who can't edit this page yet. Tick ${more.length === 1 ? "their name" : "their names"} if they should.`,
      step: 5,
      done: false,
    });
  }
  if (activity.status === "INACTIVE") {
    notices.push({
      id: INACTIVE_NOTICE,
      level: "check",
      text: "This club is marked inactive on the site, so students still won't see it. Reactivate it if it runs this year.",
      step: 8,
      done: false,
    });
  }
  return { teachers, notices: updateEditorNotice({ teachers, notices }, hasEditors) };
}

/** It is a different club after all, so it gets its own page and all of the document's teachers. */
export function leaveExisting(list: TeacherList, school: Pick<SchoolFacts, "staffDomains">): TeacherList {
  const teachers = list.teachers.map((t) => ({ ...t, include: t.email !== null && isStaffAddress(t.email, school) }));
  const notices = list.notices
    .filter((n) => ![SIMILAR_NOTICE, INACTIVE_NOTICE, MORE_TEACHERS_NOTICE].includes(n.id))
    .map((n) => (isEmailNotice(n) ? { ...n, level: "check" as const } : n));
  return { teachers, notices: updateEditorNotice({ teachers, notices }, false) };
}
