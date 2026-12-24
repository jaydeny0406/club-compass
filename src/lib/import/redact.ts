// Takes private details out of a document's text before any of it leaves the admin's computer:
// student email addresses, personal ones (Gmail and so on, which may be a student's), and phone
// numbers. The server runs this again before it stores or sends anything.

export type SchoolDomains = { staff: string[]; student: string[] };

export type Redaction = {
  text: string;
  /** How many of each were taken out, so the admin can be told. */
  studentEmails: number;
  personalEmails: number;
  phones: number;
};

export const STUDENT_EMAIL_REMOVED = "[student email removed]";
export const PERSONAL_EMAIL_REMOVED = "[personal email removed]";
export const PHONE_REMOVED = "[phone number removed]";

// PDFs sometimes put a space or a line break around the "@".
const EMAIL = /[\p{L}\p{N}._%+'’-]+\s?@\s?((?:[a-z0-9-]+\.)+[a-z]{2,})/giu;
// The first half of a student address that was cut off by a line break: "sam.lee@stu."
const CUT_OFF_STUDENT_EMAIL = /[\p{L}\p{N}._%+'’-]+@(?:stu|students?)\.(?![a-z0-9])/giu;
const PHONE = /(?<![\d-])(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}(?![\d-])/g;

const PERSONAL_PROVIDERS =
  /^(?:gmail|googlemail|yahoo|ymail|rocketmail|icloud|me|mac|outlook|hotmail|live|msn|aol|proton|protonmail|pm|gmx|mail|zoho|comcast|sbcglobal|att|verizon|xfinity|wowway)\.(?:[a-z]{2,3}\.)?[a-z]{2,4}$/i;

export function isStudentAddress(domain: string, school: SchoolDomains): boolean {
  const d = domain.toLowerCase();
  if (school.staff.includes(d)) return false;
  return school.student.some((s) => d === s || d.endsWith(`.${s}`)) || /^(?:stu|students?|pupils?)\./.test(d);
}

export function isPersonalAddress(domain: string): boolean {
  return PERSONAL_PROVIDERS.test(domain);
}

export function redact(text: string, school: SchoolDomains): Redaction {
  const counts = { studentEmails: 0, personalEmails: 0, phones: 0 };
  const cleaned = text
    .replace(EMAIL, (match, domain: string) => {
      if (isStudentAddress(domain, school)) {
        counts.studentEmails += 1;
        return STUDENT_EMAIL_REMOVED;
      }
      if (isPersonalAddress(domain)) {
        counts.personalEmails += 1;
        return PERSONAL_EMAIL_REMOVED;
      }
      return match;
    })
    .replace(CUT_OFF_STUDENT_EMAIL, () => {
      counts.studentEmails += 1;
      return STUDENT_EMAIL_REMOVED;
    })
    .split("\n")
    .map((line) =>
      // "Text @nnkeyclub to 630-555-0100" is how students join a Remind group, so it stays.
      /\bremind\b|\btext\b.*@/i.test(line)
        ? line
        : line.replace(PHONE, () => {
            counts.phones += 1;
            return PHONE_REMOVED;
          }),
    )
    .join("\n");
  return { text: cleaned, ...counts };
}
