// Who gets to edit a club's page. The admin ticks, corrects and adds teachers on the check screen;
// they only get access when the club is published or handed over.
import type { Person } from "@/lib/activities/people";
import { PERSON_NAME_MAX } from "@/lib/activities/people";
import { EMAIL_PATTERN } from "@/lib/validation/activity";
import { isStaffAddress } from "./check-people";
import { plain } from "./grounding";
import { NO_EDITOR_TEXT } from "./notices";
import { NO_EDITOR_NOTICE, type ImportNotice, type ImportTeacher, type SchoolFacts } from "./types";

export type TeacherList = { teachers: ImportTeacher[]; notices: ImportNotice[] };
export type TeacherResult = ({ ok: true } & TeacherList) | { ok: false; message: string };
type Staff = Pick<SchoolFacts, "staffDomains">;

const PEOPLE_STEP = 5;
const MAX_TEACHERS = 20;

/** Adds or removes the "no teacher can edit this page" note to match who is ticked. */
export function updateEditorNotice({ teachers, notices }: TeacherList, hasEditors: boolean): ImportNotice[] {
  if (hasEditors || teachers.some((t) => t.include && t.email)) return notices.filter((n) => n.id !== NO_EDITOR_NOTICE);
  if (notices.some((n) => n.id === NO_EDITOR_NOTICE)) return notices;
  return [...notices, { id: NO_EDITOR_NOTICE, level: "check", text: NO_EDITOR_TEXT, step: PEOPLE_STEP, done: false }];
}

function emailProblem(email: string, others: ImportTeacher[], school: Staff): string | null {
  if (!EMAIL_PATTERN.test(email)) return "Enter an email address like name@school.org.";
  if (!isStaffAddress(email, school)) return `Only school staff addresses can edit a page (ending in ${school.staffDomains.map((d) => `@${d}`).join(" or ")}).`;
  return others.some((t) => t.email === email) ? "That teacher is already on the list." : null;
}

/** Ticks or unticks a teacher, or gives them a (corrected) email, which also ticks them. */
export function changeTeacher(list: TeacherList, index: number, change: { include?: boolean; email?: string }, school: Staff, hasEditors: boolean): TeacherResult {
  const teacher = list.teachers[index];
  if (!teacher) return { ok: false, message: "That teacher isn't on the list any more. Refresh the page and try again." };
  let next: ImportTeacher = teacher;
  let notices = list.notices;

  if (change.email !== undefined) {
    const email = change.email.trim().toLowerCase();
    const problem = emailProblem(email, list.teachers.filter((_, i) => i !== index), school);
    if (problem) return { ok: false, message: problem };
    next = { name: teacher.name, title: teacher.title, email, include: true };
    notices = notices.filter((n) => n.id !== `email:${index}`);
  } else if (change.include !== undefined) {
    if (change.include && (!teacher.email || !isStaffAddress(teacher.email, school))) return { ok: false, message: "Add this teacher's school email first." };
    next = { ...teacher, include: change.include };
  }
  const teachers = list.teachers.map((t, i) => (i === index ? next : t));
  return { ok: true, teachers, notices: updateEditorNotice({ teachers, notices }, hasEditors) };
}

export function addTeacher(list: TeacherList, given: { name: string; email: string }, school: Staff, hasEditors: boolean): TeacherResult {
  const email = given.email.trim().toLowerCase();
  const problem = emailProblem(email, list.teachers, school);
  if (problem) return { ok: false, message: problem };
  if (list.teachers.length >= MAX_TEACHERS) return { ok: false, message: `You can list up to ${MAX_TEACHERS} teachers.` };
  const teachers = [...list.teachers, { name: given.name.trim().slice(0, PERSON_NAME_MAX), title: null, email, include: true }];
  return { ok: true, teachers, notices: updateEditorNotice({ teachers, notices: list.notices }, hasEditors) };
}

/** Puts a corrected email next to the teacher's name on the page. Null when they aren't listed there. */
export function withSponsorEmail(sponsors: Person[], name: string, email: string): Person[] | null {
  if (!name || !sponsors.some((s) => plain(s.name) === plain(name))) return null;
  return sponsors.map((s) => (plain(s.name) === plain(name) ? { ...s, email } : s));
}
