// Checks the people in a club's reading: who is a teacher, whose email can be used to give editing
// access, and that students never end up with either.
import { EMAIL_PATTERN } from "@/lib/validation/activity";
import { PERSON_NAME_MAX, PERSON_TITLE_MAX, type Person } from "@/lib/activities/people";
import { plain, type Source } from "./grounding";
import { editDistance } from "./match";
import { NO_EDITOR_TEXT, type NoticeList } from "./notices";
import type { ClubReading } from "./reading-schema";
import { isPersonalAddress, isStudentAddress, PERSONAL_EMAIL_REMOVED, STUDENT_EMAIL_REMOVED } from "./redact";
import { NO_EDITOR_NOTICE, type ImportTeacher, type SchoolFacts } from "./types";

const PEOPLE_STEP = 5;
const MAX_TEACHERS = 10;
const MAX_LEADERS = 20;

type Domains = Pick<SchoolFacts, "staffDomains" | "studentDomains">;

export function domainOf(email: string): string {
  return email.slice(email.lastIndexOf("@") + 1).toLowerCase();
}

/** Only the school's own staff addresses can get editing access. The database checks this again. */
export function isStaffAddress(email: string, school: Pick<Domains, "staffDomains">): boolean {
  return EMAIL_PATTERN.test(email) && school.staffDomains.includes(domainOf(email));
}

/** "ms.x@napervile203.org" -> "ms.x@naperville203.org" when it is one or two letters off. */
export function suggestStaffAddress(email: string, school: Pick<Domains, "staffDomains">): string | null {
  const domain = domainOf(email);
  const withoutEnding = (d: string) => d.replace(/\.[a-z]+$/, "");
  const meant = school.staffDomains.find((d) => d !== domain && (editDistance(d, domain) <= 2 || withoutEnding(d) === withoutEnding(domain)));
  return meant ? `${email.slice(0, email.lastIndexOf("@"))}@${meant}` : null;
}

const tidyName = (name: string) => name.replace(/\[[^\]]*\]|\([^)]*@[^)]*\)|\S+@\S+/g, " ").replace(/\s+/g, " ").replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, "");

/** True when the first contact after a name in the document is a student's (removed) email. */
function hasStudentEmail(name: string, documentText: string): boolean {
  const text = plain(documentText);
  const at = text.indexOf(plain(name));
  if (at < 0) return false;
  const after = text.slice(at + plain(name).length, at + plain(name).length + 70);
  const next = /\[student email removed\]|[^\s@]+@[^\s@]+/.exec(after);
  // Another person's name or a new sentence in between means the email is theirs.
  return next?.[0] === STUDENT_EMAIL_REMOVED && !/[,;.] ?(?:mr|mrs|ms|dr|and)\b/.test(after.slice(0, next.index));
}

export type CheckedPeople = { teachers: ImportTeacher[]; sponsors: Person[]; leaders: Person[]; contactEmail: string | null };

export function checkPeople(reading: ClubReading, documentText: string, source: Source, school: SchoolFacts, notices: NoticeList): CheckedPeople {
  const domains = { staff: school.staffDomains, student: school.studentDomains };
  const teachers: ImportTeacher[] = [];
  const leaders: Person[] = [];
  let spareEmail: string | null = null;

  const addLeader = (rawName: string, rawTitle: string) => {
    const name = tidyName(rawName).slice(0, PERSON_NAME_MAX);
    if (!name || leaders.some((l) => plain(l.name) === plain(name))) return;
    leaders.push({ name, title: tidyName(rawTitle).slice(0, PERSON_TITLE_MAX) || null });
  };

  for (const given of reading.teachers) {
    const name = tidyName(given.name).slice(0, PERSON_NAME_MAX);
    const title = tidyName(given.title).slice(0, PERSON_TITLE_MAX) || null;
    const written = given.email.trim().toLowerCase().replace(/[.,;:]+$/, "");
    let email: string | null = null;
    let suggestion: string | null = null;

    if (written && EMAIL_PATTERN.test(written)) {
      if (!source.has(written)) {
        notices.check(PEOPLE_STEP, `An email for ${name || "a teacher"} was left out because it isn't in the document as written.`);
      } else if (!isStudentAddress(domainOf(written), domains) && !isPersonalAddress(domainOf(written))) {
        email = written;
      }
    }
    if (name && !email && hasStudentEmail(name, documentText)) {
      addLeader(name, given.title);
      notices.info(PEOPLE_STEP, `${name} is listed with the teachers, but has a student email. They were added as a student leader, without editing access.`);
      continue;
    }
    if (name && !source.hasWords(name)) {
      notices.check(PEOPLE_STEP, `The name “${name}” isn't written like that in the document. Please check it.`);
    }
    if (!name) {
      if (!email) continue;
      spareEmail ??= email;
    }

    const known = teachers.findIndex((t) => (email && t.email === email) || (name && plain(t.name) === plain(name)));
    const isStaff = email !== null && isStaffAddress(email, school);
    if (email && !isStaff) {
      suggestion = suggestStaffAddress(email, school);
      if (suggestion) {
        notices.check(PEOPLE_STEP, `${name || "A teacher"}'s email looks misspelled. Did the document mean ${suggestion}?`, { quote: email, id: `email:${known < 0 ? teachers.length : known}` });
        email = null; // never shown to students until someone confirms the right one
      } else {
        notices.info(PEOPLE_STEP, `${email} isn't a school staff address, so ${name || "this person"} can't get editing access with it.`);
      }
    }

    const same = teachers[known];
    if (same) {
      same.email ??= email;
      same.title ??= title;
      same.name ||= name;
      same.include ||= isStaff;
      if (suggestion && !same.email) same.suggestion ??= suggestion;
      continue;
    }
    teachers.push({ name, title, email, include: isStaff, ...(suggestion ? { suggestion } : {}) });
  }

  for (const leader of reading.student_leaders) {
    const name = tidyName(leader.name);
    if (!name || !source.hasWords(name)) continue;
    // A teacher can't be in both lists.
    if (teachers.some((t) => plain(t.name) === plain(name))) continue;
    addLeader(leader.name, leader.title);
  }

  if (documentText.includes(PERSONAL_EMAIL_REMOVED)) {
    notices.info(PEOPLE_STEP, "The document has a personal email address here (such as Gmail). It was left out. Add a school address if there is one.");
  }
  if (teachers.length > MAX_TEACHERS || leaders.length > MAX_LEADERS) {
    notices.check(PEOPLE_STEP, `The document lists more people than a page can show. The first ${MAX_TEACHERS} teachers and ${MAX_LEADERS} student leaders were kept.`);
  }
  const kept = teachers.slice(0, MAX_TEACHERS);
  if (!kept.some((t) => t.include)) {
    notices.check(PEOPLE_STEP, NO_EDITOR_TEXT, { id: NO_EDITOR_NOTICE });
  }

  return {
    teachers: kept,
    sponsors: kept.filter((t) => t.name).map((t) => ({ name: t.name, title: t.title, ...(t.email ? { email: t.email } : {}) })),
    leaders: leaders.slice(0, MAX_LEADERS),
    contactEmail: checkClubEmail(reading.club_email, source, domains) ?? spareEmail,
  };
}

function checkClubEmail(raw: string, source: Source, domains: { staff: string[]; student: string[] }): string | null {
  const email = raw.trim().toLowerCase().replace(/[.,;:]+$/, "");
  if (!EMAIL_PATTERN.test(email) || !source.has(email)) return null;
  return isStudentAddress(domainOf(email), domains) || isPersonalAddress(domainOf(email)) ? null : email;
}
