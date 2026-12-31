import { describeLogEntry, type LogEntry } from "@/lib/admin/history";
import { codeFromName } from "@/lib/admin/codes";
import { gmailLink, invitationMessage, mailtoLink, reminderMessage, signInMessage } from "@/lib/admin/messages";
import { oneYearLater, schoolYearName } from "@/lib/admin/school-year";
import { lastYearNote, uncheckedSource } from "@/lib/activities/page-check";
import { categorySchema, schoolSettingsSchema, schoolYearSchema } from "@/lib/validation/admin";
import { issuesToErrors } from "@/lib/validation/schedule";

const invitation = (clubs: string[]) =>
  invitationMessage({ school: "North High", clubs, link: "https://clubs.test/s/north/invite/abc", until: "Jan 30, 2027", sender: "Jordan Admin" });

describe("the emails an administrator sends", () => {
  it("invites a teacher with a private link, the clubs, and how long it works", () => {
    const { subject, body } = invitation(["Chess Club"]);
    expect(subject).toBe("Your club page on Club Compass");
    expect(body).toContain("You can edit the page of Chess Club.");
    expect(body).toContain("\nhttps://clubs.test/s/north/invite/abc\n");
    expect(body).toContain("works until Jan 30, 2027");
    expect(body.endsWith("Thank you!\nJordan Admin")).toBe(true);
  });
  it("lists the clubs when there are many", () => {
    expect(invitation(["Chess Club", "Kite Club"]).body).toContain("You can edit the page of Chess Club and Kite Club.");
    expect(invitation(["A", "B", "C", "D"]).body).toContain("these clubs:\n- A\n- B\n- C\n- D\n");
  });
  it("reminds one club's teachers, or everyone", () => {
    const one = reminderMessage({ club: "Chess Club", year: "2027-2028", link: "https://clubs.test/x", sender: "Jordan Admin" });
    expect(one.subject).toBe("Please check the page of Chess Club on Club Compass");
    expect(one.body).toContain("nobody has checked it yet for 2027-2028");
    expect(reminderMessage({ club: null, year: "2027-2028", link: "https://clubs.test/x", sender: "J" }).body).toContain("the page of your club");
  });
  it("opens finished in Gmail", () => {
    const link = new URL(gmailLink({ to: ["a+b@school.test"] }, { subject: "Chess & more", body: "Line 1\nLine 2: 50% #1" })!);
    expect(link.origin + link.pathname).toBe("https://mail.google.com/mail/");
    expect(Object.fromEntries(link.searchParams)).toEqual({ view: "cm", fs: "1", to: "a+b@school.test", su: "Chess & more", body: "Line 1\nLine 2: 50% #1" });
  });
  it("opens finished in the computer's email app", () => {
    const link = mailtoLink({ to: ["a+b@school.test"], bcc: [] }, { subject: "Chess & more", body: "Line 1\nLine 2" })!;
    expect(link).toBe("mailto:a%2Bb@school.test?subject=Chess%20%26%20more&body=Line%201%0D%0ALine%202");
  });
  it("hides the other people's addresses when there are several", () => {
    const bcc = ["a@school.test", "b@school.test"];
    const message = signInMessage({ school: "North High", link: "https://clubs.test/s/north/staff/activities", sender: "Jordan Admin" });
    expect(new URL(gmailLink({ to: [], bcc }, message)!).searchParams.get("bcc")).toBe(bcc.join(","));
    expect(new URL(gmailLink({ to: [], bcc }, message)!).searchParams.has("to")).toBe(false);
    expect(mailtoLink({ to: [], bcc }, message)).toMatch(/^mailto:\?bcc=a%40school\.test%2Cb%40school\.test&subject=/);
  });
  it("offers no link that is too long to work", () => {
    const message = signInMessage({ school: "North High", link: "https://clubs.test/", sender: "J" });
    const many = (n: number) => ({ to: [], bcc: Array.from({ length: n }, (_, i) => `teacher.number${i}@school.test`) });
    expect(mailtoLink(many(5), message)).not.toBeNull();
    expect(mailtoLink(many(60), message)).toBeNull();
    expect(gmailLink(many(60), message)).not.toBeNull();
    expect(gmailLink(many(400), message)).toBeNull();
  });
});

describe("a school year", () => {
  it("is named after its dates", () => {
    expect(schoolYearName("2027-08-11", "2028-05-26")).toBe("2027-2028");
    expect(schoolYearName("2027-01-11", "2027-12-10")).toBe("2027");
  });
  it("suggests the same days of the week a year later", () => {
    expect(oneYearLater("2026-08-12")).toBe("2027-08-11");
  });
  const problems = (first_day: string, last_day: string) => {
    const result = schoolYearSchema.safeParse({ first_day, last_day });
    return result.success ? {} : issuesToErrors(result.error.issues);
  };
  it("accepts dates that make sense", () => {
    expect(problems("2027-08-11", "2028-05-26")).toEqual({});
  });
  it("explains what is wrong with the others", () => {
    expect(problems("", "")).toEqual({ first_day: "Enter the first day of school.", last_day: "Enter the last day of school." });
    expect(problems("2027-02-30", "2028-05-26")).toEqual({ first_day: "Enter a valid date." });
    expect(problems("2027-08-11", "2027-05-26").last_day).toMatch(/after the first day/);
    expect(problems("2027-08-11", "2029-05-26").last_day).toMatch(/longer than a school year/);
  });
});

describe("whether a page was checked", () => {
  const at = (day: number) => `2027-06-0${day}T12:00:00.000+00:00`;
  const page = (over: object) => uncheckedSource({ carried_over_at: null, imported_at: null, last_verified_at: null, ...over });
  it("is about pages that were copied, not about a new one", () => {
    expect(page({})).toBeNull();
    expect(uncheckedSource(undefined)).toBeNull();
  });
  it("counts from the new school year", () => {
    expect(page({ carried_over_at: at(1) })).toBe("LAST_YEAR");
    expect(page({ carried_over_at: at(1), last_verified_at: at(2) })).toBeNull();
  });
  it("counts from the import, whose publishing isn't a check", () => {
    expect(page({ imported_at: at(1) })).toBe("DOCUMENT");
    expect(page({ imported_at: at(1), last_verified_at: at(1) })).toBe("DOCUMENT");
    expect(page({ imported_at: at(1), last_verified_at: at(2) })).toBeNull();
  });
  it("tells students which year is meant", () => {
    expect(lastYearNote("2027-2028").title).toBe("Not checked yet for 2027-2028");
  });
});

describe("the history in words", () => {
  const say = (over: Partial<LogEntry>) => {
    const entry: LogEntry = { id: 1, at: "", action: "CLUB_ADDED", detail: null, who: "Ms. Patel", about: null, club: { id: "1", name: "Chess Club" }, ...over };
    const { who, before, after } = describeLogEntry(entry);
    return [who, before, entry.club?.name, after].filter(Boolean).join(" ");
  };
  it("says what happened to a club", () => {
    expect(say({ action: "CLUB_EDITED" })).toBe("Ms. Patel changed the page of Chess Club");
    expect(say({ action: "STATUS", detail: "SUBMITTED" })).toBe("Ms. Patel sent Chess Club for review");
    expect(say({ action: "STATUS", detail: "INACTIVE" })).toBe("Ms. Patel marked Chess Club inactive");
    expect(say({ action: "CHECKED" })).toBe("Ms. Patel confirmed that the page of Chess Club is up to date");
    expect(say({ action: "CLUB_DELETED", club: { id: null, name: "Chess Club" } })).toBe("Ms. Patel deleted Chess Club");
  });
  it("names teachers by name, or by address while they have no account", () => {
    expect(say({ action: "TEACHER_ADDED", about: "Mr. Kim" })).toBe("Ms. Patel added Mr. Kim as a teacher of Chess Club");
    expect(say({ action: "TEACHER_REMOVED", detail: "kim@school.test" })).toBe("Ms. Patel removed kim@school.test from Chess Club");
  });
  it("says who got or lost access", () => {
    const people = { club: null, about: "Mr. Kim" };
    expect(say({ action: "ROLE", detail: "ADMIN", ...people })).toBe("Ms. Patel made Mr. Kim an administrator");
    expect(say({ action: "ROLE", detail: "STAFF", ...people })).toBe("Ms. Patel took away the admin access of Mr. Kim");
    expect(say({ action: "ROLE", detail: "ADMIN", club: null })).toBe("Ms. Patel made someone an administrator");
    expect(say({ action: "ACCESS_OFF", ...people })).toBe("Ms. Patel turned off the access of Mr. Kim");
  });
  it("still works when the account is gone", () => {
    expect(say({ who: null })).toBe("Someone added Chess Club");
    expect(say({ action: "SCHOOL_YEAR", detail: "2027-2028", club: null })).toBe("Ms. Patel started the school year 2027-2028");
  });
});

describe("categories, formats and settings", () => {
  it("makes an internal name that the database accepts", () => {
    expect(codeFromName("Café & Baking", [])).toBe("CAFE_BAKING");
    expect(codeFromName("STEM", ["STEM", "STEM_2"])).toBe("STEM_3");
    expect(codeFromName("3D printing", [])).toBe("D_PRINTING");
    expect(codeFromName("日本語", [])).toBe("GROUP");
    for (const name of ["  a  b ", "__x__", "a".repeat(60)]) expect(codeFromName(name, [])).toMatch(/^[A-Z][A-Z0-9_]*$/);
  });
  it("asks for a name and one of the colors", () => {
    expect(categorySchema.parse({ name: "  Food \n science ", color_key: "stem" })).toEqual({ name: "Food science", color_key: "stem" });
    const wrong = categorySchema.safeParse({ name: "", color_key: "pink" });
    expect(issuesToErrors(wrong.error!.issues)).toEqual({ name: "Enter a name.", color_key: "Choose a color." });
  });
  it("reads the two switches", () => {
    expect(schoolSettingsSchema.parse({ name: "North High", staff_add: "no", review: "yes" })).toEqual({
      name: "North High", staff_can_create_activities: false, require_review: true,
    });
  });
});
