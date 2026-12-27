import { checkReading } from "@/lib/import/check-reading";
import { suggestStaffAddress } from "@/lib/import/check-people";
import { doubtAboutTime, leftoverBlanks, makeSource, mentionsDate, mentionsDay } from "@/lib/import/grounding";
import { cleanClubName, compareNames, findExisting } from "@/lib/import/match";
import { planClubs, textOfRanges, type PlannedClub } from "@/lib/import/outline";
import { emptyReading, type ClubReading, type Outline, type OutlineEntry } from "@/lib/import/reading-schema";
import { redact } from "@/lib/import/redact";
import { isSchoolSport } from "@/lib/import/sports";
import { NO_EDITOR_NOTICE, NOT_ON_PAGE_NOTICE, type ImportNotice, type SchoolFacts } from "@/lib/import/types";
import { practiceReader, practiceText } from "@/features/import/practice-reader";
import { CATEGORY_CODES, FORMAT_CODES } from "@/lib/import/reading-schema";

const SCHOOL: SchoolFacts = {
  timeZone: "America/Chicago",
  today: "2026-12-23",
  yearStart: "2026-08-12",
  yearEnd: "2027-05-28",
  staffDomains: ["naperville203.org"],
  studentDomains: ["stu.naperville203.org"],
  formats: FORMAT_CODES.map((code) => ({ id: `format-${code}`, code })),
  categories: CATEGORY_CODES.map((code) => ({ id: `category-${code}`, code })),
};

/** The notes of one kind. "Nobody can edit this page yet" is left out: most of these short examples name no teacher. */
const said = (notices: ImportNotice[], level: ImportNotice["level"]) => notices.filter((n) => n.level === level && n.id !== NO_EDITOR_NOTICE).map((n) => n.text);

/** Checks a reading against a short text, both given in the test. */
function check(text: string, over: Partial<ClubReading>, name = "Test Club") {
  return checkReading({ ...emptyReading(name), ...over }, `${name}\n${text}`, name, SCHOOL);
}
const meeting = (over: Partial<ClubReading["meetings"][number]>): ClubReading["meetings"][number] => ({
  name: "", how_often: "WEEKLY", days: ["TUE"], weeks_of_month: [], start_time: "15:15", end_time: "16:15", place: "", note: "", words: "", season: "NOT_STATED", ...over,
});
const date = (over: Partial<ClubReading["dates"][number]>): ClubReading["dates"][number] => ({
  title: "Event", kind: "OTHER", month: 4, day: 17, year: "", weekday: "NOT_STATED", last_month: 0, last_day: 0, start_time: "", end_time: "", place: "", note: "", words: "", confirmed: "YES", ...over,
});

describe("the practice directory, from document to pages", () => {
  const lines = redact(practiceText(), { staff: SCHOOL.staffDomains, student: SCHOOL.studentDomains }).text.split("\n");
  let clubs: PlannedClub[] = [];
  let leftOut: { name: string; reason: string }[] = [];
  const read = async (name: string) => {
    const club = clubs.find((c) => c.name === name)!;
    const text = textOfRanges(lines, club.ranges);
    const { reading } = await practiceReader.readClub({ name: club.name, text });
    return { text, ...checkReading(reading, text, club.name, SCHOOL) };
  };
  beforeAll(async () => {
    ({ clubs, leftOut } = planClubs((await practiceReader.outline(lines)).outline, lines));
  });

  it("finds every club, and says what was left out and why", () => {
    expect(clubs.map((c) => c.name)).toEqual([
      "Bands", "Board Game Guild", "Cooking Around the World", "Debate Workshop", "Kite Club", "Morning Math League", "Recycling Crew", "Science Olympiad", "Stargazers",
    ]);
    expect(leftOut).toEqual([
      { name: "Girls' Golf", reason: "SPORT" },
      { name: "Juggling Club", reason: "LISTED_ONLY" },
      { name: "Starting a New Club", reason: "OTHER" },
    ]);
  });

  it("gives each club its own lines only", async () => {
    const { text } = await read("Kite Club");
    expect(text).toMatch(/^Kite Club\nSponsor: Mr\. Lee/);
    expect(text).toContain("kite4me");
    expect(text).not.toContain("Morning Math");
    expect(text).not.toContain("avery.stone@");
  });

  it("fills in a page from a complete write-up, with nothing to look at", async () => {
    const { answers, teachers, notices } = await read("Kite Club");
    expect(said(notices, "check")).toEqual([]);
    expect(said(notices, "info")).toEqual(["One date that has already passed was left out.", "In the document, but not on the page"]);
    expect(notices.find((n) => n.id === NOT_ON_PAGE_NOTICE)?.list).toEqual([
      "Service hours: Members can earn up to 10 hours by running the kite table.",
      "Travel: One bus trip to the festival in January.",
      "Dues: $15 per year for kite materials. Ask Mr. Lee if you need help paying.",
      "Stay in touch: Google Classroom code kite4me",
    ]);
    // What the club does during the year is part of the summary.
    expect(answers.profile.summary).toMatch(/^We design, build and fly our own kites\.[^]*\n\n- Build a diamond kite[^]*\n- Run a kite table at the elementary school fair$/);
    expect(answers).toMatchObject({
      name: "Kite Club",
      activity_type_id: "format-CLUB",
      primary_category_id: "category-RECREATION",
      additional_category_ids: ["category-ARTS"],
      profile: {
        team_format: "INDIVIDUAL",
        sponsors: [{ name: "Mr. Lee", title: "Sponsor", email: "teacher@naperville203.org" }],
        student_leaders: [{ name: "Avery Stone", title: "President" }],
        join_type: "OPEN", join_any_time: "YES", service_hours: "YES",
      },
      meetings: [{ recurrence_type: "WEEKLY", weekdays: [2], start_time: "15:15", end_time: "16:15", location: "Room 214", attendance_requirement: "VARIES" }],
      events: [{ title: "Spring Kite Day", starts_at: "2027-04-17T15:00:00.000Z", ends_at: "2027-04-17T19:00:00.000Z", location: "Meadow Park" }],
    });
    expect(teachers).toEqual([{ name: "Mr. Lee", title: "Sponsor", email: "teacher@naperville203.org", include: true }]);
  });

  it("never copies a student's email anywhere", async () => {
    for (const club of clubs) expect(JSON.stringify(await read(club.name))).not.toMatch(/@stu\./);
  });

  it("gives two teachers access, and keeps a monthly evening without an end time", async () => {
    const { answers, teachers, notices } = await read("Stargazers");
    expect(teachers.filter((t) => t.include).map((t) => t.email)).toEqual(["sponsor@naperville203.org", "coach@naperville203.org"]);
    expect(answers.meetings).toMatchObject([{ recurrence_type: "MONTHLY", weekdays: [3], month_weeks: [2], start_time: "19:00", end_time: null, location: "Planetarium" }]);
    expect(said(notices, "check")).toEqual([]);
    expect(said(notices, "info")).toEqual(["The document gives no end time, so students only see when it starts."]);
  });

  it("uses an email that was hidden behind a name", async () => {
    const { answers, teachers } = await read("Board Game Guild");
    expect(teachers).toEqual([{ name: "Mr. Rivera", title: null, email: "coach@naperville203.org", include: true }]);
    expect(answers.meetings[0]).toMatchObject({ recurrence_type: "BIWEEKLY", weekdays: [5] });
  });

  it("asks about a misspelled teacher email and a date on the wrong weekday", async () => {
    const { answers, teachers, notices } = await read("Debate Workshop");
    expect(teachers).toEqual([{ name: "Mrs. Okafor", title: "Coach", email: null, include: false, suggestion: "mrs.okafor@naperville203.org" }]);
    expect(answers.profile.sponsors).toEqual([{ name: "Mrs. Okafor", title: "Coach" }]);
    const checks = said(notices, "check");
    expect(checks).toHaveLength(2);
    expect(checks).toEqual(expect.arrayContaining([
      "Mrs. Okafor's email looks misspelled. Did the document mean mrs.okafor@naperville203.org?",
      "The document says Saturday for “Home tournament”, but Feb 14, 2027 is a Sunday. It was left out. Add it once you know the right day.",
    ]));
    expect(notices.some((n) => n.id === NO_EDITOR_NOTICE)).toBe(true);
    expect(answers.events).toMatchObject([{ title: "State tournament", all_day: true, starts_at: "2027-03-18T05:00:00.000Z", ends_at: "2027-03-21T05:00:00.000Z" }]);
  });

  it("asks about a time that contradicts itself", async () => {
    const { answers, notices } = await read("Morning Math League");
    expect(answers.meetings).toMatchObject([{ start_time: "06:50", end_time: "07:30" }]);
    expect(said(notices, "check")).toEqual(["The document mixes morning and afternoon here. The page says 6:50–7:30 AM. Please check it."]);
  });

  it("leaves a blank blank when the document never says when a club meets", async () => {
    const { answers, notices } = await read("Recycling Crew");
    expect(answers.meetings).toEqual([]);
    expect(answers.profile).toMatchObject({ schedule_notes: null, service_hours: "YES" });
    expect(notices).toContainEqual(expect.objectContaining({ level: "info", quote: "Travel: [Yes/No]" }));
  });

  it("puts a band program on one page that a search for one band still finds", async () => {
    const { answers } = await read("Bands");
    expect(answers.tags).toEqual(expect.arrayContaining(["concert band", "jazz band", "pep band"]));
    expect(answers.meetings.map((m) => m.title)).toEqual(["Jazz Band", "Pep Band"]);
    expect(answers.meetings[1]).toMatchObject({ season: "FALL" });
    expect(answers.events.map((e) => e.title)).toEqual(["Spring Concert"]);
  });

  it("keeps a sign-up deadline that has passed, so students see sign-up is closed", async () => {
    const { answers, teachers, notices } = await read("Cooking Around the World");
    expect(answers.profile).toMatchObject({ join_window_end: "2026-10-01", join_type: "APPLICATION", signup_url: "https://example.org/cooking-form" });
    expect(answers.meetings).toMatchObject([{ recurrence_type: "MONTHLY", weekdays: [4], month_weeks: [], start_time: "15:15", end_time: "17:00" }]);
    expect(teachers).toEqual([{ name: "Mr. Bello", title: "Sponsor", email: "mr.bello@naperville203.org", include: true }]);
    expect(said(notices, "info").join(" ")).toMatch(/personal email address/);
    const notOnPage = notices.find((n) => n.id === NOT_ON_PAGE_NOTICE);
    expect(notOnPage?.level).toBe("info");
    expect(notOnPage?.list).toContain("Member limit: We can only take 24 members because of the size of the kitchen.");
    expect(notOnPage?.list).toContain("Food allergies: Please tell us about any food allergies on the form.");
  });
});

describe("what a club does during the year", () => {
  const about = "We build and fly kites together.";
  const projects = Array.from({ length: 40 }, (_, i) => `- Project ${i + 1} is a new kite.`);

  it("follows the summary as far as it fits in 200 words, and the admin sees the rest", () => {
    const { answers, notices } = check([about, ...projects].join("\n"), { summary: about, what_we_do: projects.join("\n") });
    const summary = String(answers.profile.summary);
    // Only whole lines: 6 words, then as many projects of 7 words (with the dash) as fit.
    expect(summary.startsWith(`${about}\n\n- Project 1 is a new kite.\n`)).toBe(true);
    expect(summary.endsWith("- Project 27 is a new kite.")).toBe(true);
    const note = notices.find((n) => n.text.startsWith("A summary can have 200 words"));
    expect(note).toMatchObject({ level: "info", step: 2 });
    expect(note?.quote).toMatch(/^- Project 28 /);
  });
  it("is the summary when the document has no other description", () => {
    expect(check(projects[0]!, { what_we_do: projects[0]! }).answers.profile.summary).toBe(projects[0]);
  });
});

describe("answers the document doesn't support", () => {
  it("drops an email that isn't in the document, and says so", () => {
    const r = check("Sponsor: Mr. Lee", { teachers: [{ name: "Mr. Lee", email: "mr.lee@naperville203.org", title: "" }] });
    expect(r.teachers).toEqual([{ name: "Mr. Lee", title: null, email: null, include: false }]);
    expect(said(r.notices, "check")[0]).toMatch(/left out because it isn't in the document/);
  });
  it("never gives an outside address editing access", () => {
    const r = check("Coach: Pat Doe, pat@dance-studio.com", { teachers: [{ name: "Pat Doe", email: "pat@dance-studio.com", title: "Coach" }] });
    expect(r.teachers[0]).toMatchObject({ email: "pat@dance-studio.com", include: false });
    expect(said(r.notices, "info")[0]).toMatch(/isn't a school staff address/);
  });
  it("moves a student listed among the sponsors to the student leaders", () => {
    const r = check("Sponsors: Mr. Lee (teacher@naperville203.org), Avery Stone ([student email removed])", {
      teachers: [{ name: "Mr. Lee", email: "teacher@naperville203.org", title: "" }, { name: "Avery Stone", email: "", title: "" }],
    });
    expect(r.teachers.map((t) => t.name)).toEqual(["Mr. Lee"]);
    expect(r.answers.profile.student_leaders).toEqual([{ name: "Avery Stone", title: null }]);
    expect(said(r.notices, "check")).toEqual([]);
  });
  it("doesn't take the student's email for the teacher named before them", () => {
    const r = check("Mr. Lee, Avery Stone [student email removed]", { teachers: [{ name: "Mr. Lee", email: "", title: "" }], student_leaders: [{ name: "Avery Stone", title: "" }] });
    // Without a comma rule for unknown names this is ambiguous, so the teacher must at least not get access.
    expect(r.teachers.every((t) => !t.include)).toBe(true);
  });
  it("flags amounts, times and wording that aren't in the document", () => {
    const r = check("It costs $15 to join. Meets Tuesdays 3:15 to 4:15.", {
      join_note: "It costs $25 to join.", meetings: [meeting({ start_time: "15:45", words: "Meets Tuesdays 3:15 to 4:15." })],
      summary: "Members explore ancient castles while learning pottery, archery and falconry together.",
    });
    const checks = said(r.notices, "check").join("\n");
    expect(checks).toMatch(/mentions 25, which isn't in the document/);
    expect(checks).toMatch(/3:45 PM isn't written like that/);
    expect(checks).toMatch(/“Summary” uses words that aren't in the document/);
  });
  it("drops a link that isn't in the document", () => {
    const r = check("See example.org/kites", { website: "https://example.org/kites", sign_up_link: "https://evil.example.com/form" });
    expect(r.answers.profile).toMatchObject({ website_url: "https://example.org/kites", signup_url: null });
    expect(said(r.notices, "check")).toContain("A sign-up link was left out because it isn't in the document as written.");
  });
  it.each([
    ["mrs.okafor@napervile203.org", "mrs.okafor@naperville203.org"],
    ["mrs.okafor@naperville203.com", "mrs.okafor@naperville203.org"],
    ["mrs.okafor@naperville203.org", null],
    ["pat@dance-studio.com", null],
  ])("suggests a correction for %s: %s", (email, suggestion) => {
    expect(suggestStaffAddress(email, SCHOOL)).toBe(suggestion);
  });
  it("ignores counts the document doesn't have", () => {
    const r = check("We have about 45 members.", { member_count: "45" });
    expect(r.answers.profile.approx_participants).toBe(45);
    expect(check("We have many members.", { member_count: "60" }).answers.profile.approx_participants).toBeNull();
  });
});

describe("meeting times", () => {
  it("rounds to 5 minutes and says so", () => {
    const r = check("Tuesdays 3:14 - 4:15 PM", { meetings: [meeting({ start_time: "15:14", words: "Tuesdays 3:14 - 4:15 PM" })] });
    expect(r.answers.meetings[0]).toMatchObject({ start_time: "15:15", end_time: "16:15" });
    expect(said(r.notices, "info")).toContain("The document says 3:14 PM. Times here are in 5-minute steps, so the page says 3:15 PM.");
  });
  it("shows the document's own words when there is no time", () => {
    const r = check("We meet Tuesdays after school in Room 9.", { meetings: [meeting({ start_time: "", end_time: "", place: "Room 9", words: "We meet Tuesdays after school in Room 9." })] });
    expect(r.answers.meetings).toEqual([]);
    expect(r.answers.profile.schedule_notes).toBe("We meet Tuesdays after school in Room 9.");
    expect(said(r.notices, "info")).toContain("The document gives no start time for this, so the page shows its own words. Add the start time if you know it.");
  });
  it("leaves out an end time before the start, and questions a 12-hour meeting", () => {
    const early = check("Tuesdays 3:15 to 2:15 PM", { meetings: [meeting({ end_time: "14:15", words: "Tuesdays 3:15 to 2:15 PM" })] });
    expect(early.answers.meetings[0]).toMatchObject({ start_time: "15:15", end_time: null });
    expect(said(early.notices, "check").join()).toMatch(/is before the start time/);
    const long = check("Tuesdays 7:00 AM to 7:00 PM", { meetings: [meeting({ start_time: "07:00", end_time: "19:00", words: "Tuesdays 7:00 AM to 7:00 PM" })] });
    expect(said(long.notices, "check").join()).toMatch(/would last from 7:00 AM–7:00 PM/);
  });
  it.each([
    ["Tuesdays before school at 7:15", "19:15", "SHOULD_BE_MORNING"],
    ["Tuesdays after school at 3:15", "03:15", "SHOULD_BE_LATER"],
    ["before school, 6:50 - 7:30 pm", "06:50", "MIXED"],
    ["after school, 3:15 am", "15:15", "MIXED"],
    ["Mondays 7 AM before school and Tuesdays after school at 3:15 PM", "15:15", null],
    ["Tuesdays 3:15", "15:15", null],
    ["evenings at 7 pm", "19:00", null],
  ])("%s, read as %s: %s", (words, start, doubt) => {
    expect(doubtAboutTime(words, start)).toBe(doubt);
  });
  it("questions a day the document doesn't mention", () => {
    const r = check("Tuesdays 3:15 to 4:15", { meetings: [meeting({ days: ["TUE", "THU"], words: "Tuesdays 3:15 to 4:15" })] });
    expect(said(r.notices, "check")).toEqual(["The document doesn't clearly say Thursday. Please check the day."]);
  });
});

describe("dates", () => {
  it("works out the year from the school year", () => {
    const r = check("Fall show Oct 3. Spring show April 17.", { dates: [date({ title: "Fall show", month: 10, day: 3 }), date({ title: "Spring show" })] });
    expect(r.answers.events.map((e) => [e.title, e.starts_at.slice(0, 10)])).toEqual([["Spring show", "2027-04-17"]]);
    expect(said(r.notices, "info")).toContain("One date that has already passed was left out.");
  });
  it("leaves out a date from an old school year", () => {
    const r = check("First meeting: September 10, 2024", { dates: [date({ title: "First meeting", month: 9, day: 10, year: "2024", words: "First meeting: September 10, 2024" })] });
    expect(r.answers.events).toEqual([]);
    expect(said(r.notices, "info")).toContain("“First meeting” is dated Sep 10, 2024, which isn't in this school year, so it was left out.");
  });
  it("leaves out dates the document doesn't have, and impossible ones", () => {
    const r = check("Show in spring", { dates: [date({}), date({ title: "Odd", month: 2, day: 30 })] });
    expect(r.answers.events).toEqual([]);
    expect(said(r.notices, "check")).toHaveLength(2);
  });
  it("keeps past tryouts, because they say whether students can still join", () => {
    const r = check("Tryouts September 2 at 3:30 PM", { dates: [date({ title: "Tryouts", kind: "TRYOUT", month: 9, day: 2, start_time: "15:30" })] });
    expect(r.answers.events).toMatchObject([{ event_type: "TRYOUT", all_day: false }]);
  });
  it.each([
    ["February 14", true], ["Feb. 14th", true], ["2/14", true], ["02/14/2027", true], ["14 February", true], ["Feb 12-14", true], ["Feb 12, 13 and 14", true],
    ["February 4", false], ["February 141", false], ["12/14", false], ["March 14", false],
  ])("%s mentions February 14: %s", (text, expected) => {
    expect(mentionsDate(text, 2, 14)).toBe(expected);
  });
});

describe("reading days and times in the document", () => {
  it.each([
    ["Tuesdays", 2, true], ["Tues/Thurs", 4, true], ["M/W/F", 3, true], ["T/Th", 4, true], ["MWF", 5, true], ["Mon-Fri", 3, true], ["every day after school", 1, true],
    ["Monday", 2, false], ["the month", 1, false], ["Saturday", 7, false], ["a wonderful sunset", 7, false],
  ])("%s, day %i: %s", (text, day, expected) => {
    expect(mentionsDay(text, day)).toBe(expected);
  });
  it.each([
    ["3:15 PM", "15:15", true], ["3.15pm", "15:15", true], ["315pm", "15:15", true], ["at 3", "15:00", true], ["3-4 pm", "16:00", true], ["3 - 4:30", "15:00", true],
    ["13:15", "15:15", false], ["Room 315", "15:15", false], ["3:15", "15:00", false], ["noon", "12:00", true],
  ])("%s has %s: %s", (text, time, expected) => {
    expect(makeSource(text).hasTime(time)).toBe(expected);
  });
  it("finds template blanks but not join codes", () => {
    expect(leftoverBlanks("Travel: [Yes/No]\nFirst meeting: [Date]\nCode: [eznf4qgm]").map((b) => b.blank)).toEqual(["[Yes/No]", "[Date]"]);
  });
});

describe("clubs that are already on the site", () => {
  it.each([
    ["Science Olympiad", "Science Olympiad Team", "same"],
    ["Kite Club 2026-27", "Kite Club", "same"],
    ["Future Business Leaders of America (FBLA)", "FBLA", "same"],
    ["Math Club", "Math Team", "similar"],
    ["Stargazer", "Stargazers", "similar"],
    ["National Honor Society", "NHS", "similar"],
    ["Chess Club", "Chess Team", "similar"],
    ["Kite Club", "Knitting Club", null],
    ["Art Club", "Drama Club", null],
    ["Concert Choir", "Concert Band", null],
  ])("%s and %s: %s", (a, b, match) => {
    expect(compareNames(a, b)).toBe(match);
    expect(compareNames(b, a)).toBe(match);
  });
  it("prefers an exact match", () => {
    expect(findExisting("Math Team", [{ name: "Math Club" }, { name: "Math Team" }])).toEqual({ activity: { name: "Math Team" }, match: "same" });
    expect(findExisting("Kite Club", [{ name: "Chess Club" }])).toBeNull();
  });
  it("tidies names", () => {
    expect(cleanClubName("# KITE CLUB (2026-2027):")).toBe("Kite Club");
    expect(cleanClubName("DECA")).toBe("DECA");
  });
});

describe("sports are never added", () => {
  it.each(["Girls' Field Hockey", "Boys Tennis", "Varsity Football", "Girls\u2019 Golf", "Track & Field", "Wrestling", "Boys' Soccer (JV)", "Swimming and Diving"])("%s is a sport", (name) => {
    expect(isSchoolSport(name)).toBe(true);
  });
  it.each(["Ski Club", "Table Tennis Club", "Bass Fishing", "Pickleball Club", "Esports", "Intramural Basketball", "Fantasy Football Club", "Dance Marathon", "Unified Soccer Club"])("%s is a club", (name) => {
    expect(isSchoolSport(name)).toBe(false);
  });
});

describe("splitting the document", () => {
  const entry = (name: string, start_line: number, end_line: number, kind: OutlineEntry["kind"] = "CLUB"): OutlineEntry => ({ name, start_line, end_line, kind });
  const plan = (entries: OutlineEntry[], lines: string[], shared_lines: number[] = []) => planClubs({ entries, shared_lines } satisfies Outline, lines);
  const lines = ["Kite Club", "We fly kites on Tuesdays.", "Room 214", "Chess Club", "We play chess on Fridays.", "Kite Club", "Dues are fifteen dollars."];

  it("joins two parts about the same club and never overlaps", () => {
    const { clubs } = plan([entry("Kite Club", 1, 4), entry("Chess Club", 4, 5), entry("Kite Club", 6, 7)], lines);
    expect(clubs).toEqual([{ name: "Kite Club", ranges: [[1, 3], [6, 7]] }, { name: "Chess Club", ranges: [[4, 5]] }]);
  });
  it("gives lines nobody claimed to the club before them, and reports a long stretch", () => {
    expect(plan([entry("Kite Club", 1, 2), entry("Chess Club", 4, 5)], lines).clubs[0]!.ranges).toEqual([[1, 3]]);
    const long = [...lines.slice(0, 3), ...Array.from({ length: 15 }, (_, i) => `A missed line about something else, number ${i}`), "Chess Club", "We play chess on Fridays."];
    expect(plan([entry("Kite Club", 1, 3), entry("Chess Club", 19, 20)], long).leftOut).toEqual([expect.objectContaining({ reason: "NOT_READ" })]);
  });
  it("reads a rule for every club together with each of them", () => {
    const { clubs } = plan([entry("Kite Club", 2, 3), entry("Chess Club", 4, 5)], ["All clubs meet at 3:15.", ...lines.slice(1)], [1]);
    expect(clubs.map((c) => c.ranges[0])).toEqual([[1, 1], [1, 1]]);
  });
  it("ignores line numbers that don't exist", () => {
    expect(plan([entry("Kite Club", 0, 3), entry("Chess Club", 4, 99)], lines).clubs).toEqual([{ name: "Chess Club", ranges: [[4, 7]] }]);
  });
});
