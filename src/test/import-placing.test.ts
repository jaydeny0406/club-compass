import { readFileSync } from "node:fs";
import type { ActivityRecord } from "@/lib/activities/records";
import { ALL_FIELDS } from "@/lib/activities/questionnaire";
import { canPublish, countNewEditors, groupOf, hasEditor, isOpenImportDraft, type ClubView, type TeacherView } from "@/lib/import/club-view";
import { ANSWER_GROUPS, answersRequired, compareWithSite, relevantNotices } from "@/lib/import/compare-site";
import { joinExisting, leaveExisting, placeClub, type SiteActivity } from "@/lib/import/place-club";
import { addTeacher, changeTeacher, updateEditorNotice, withSponsorEmail, type TeacherList } from "@/lib/import/teachers";
import { NO_EDITOR_NOTICE, NOT_ON_PAGE_NOTICE, SIMILAR_NOTICE, type ImportAnswers, type ImportNotice, type ImportTeacher } from "@/lib/import/types";

const SCHOOL = { staffDomains: ["naperville203.org"] };
const teacher = (over: Partial<ImportTeacher> = {}): ImportTeacher => ({ name: "Mr. Lee", title: null, email: "teacher@naperville203.org", include: true, ...over });
const notice = (over: Partial<ImportNotice> = {}): ImportNotice => ({ id: "n1", level: "check", text: "Look at this", step: 3, done: false, ...over });
const site = (over: Partial<SiteActivity> = {}): SiteActivity => ({ id: "a1", name: "Kite Club", status: "PUBLISHED", editorEmails: [], ...over });
const club = (name: string, list: Partial<TeacherList> = {}) => ({ answers: { name }, teachers: [teacher()], notices: [] as ImportNotice[], ...list });
const ids = (notices: ImportNotice[]) => notices.map((n) => n.id);

describe("matching with clubs that are already on the site", () => {
  it("makes a new page when nothing on the site is like it", () => {
    expect(placeClub(club("Kite Club"), [site({ name: "Chess Club" })], new Set())).toMatchObject({ activityId: null, notices: [] });
  });
  it("adds to the page with the same name, and prefers one that students can see", () => {
    const pages = [site({ id: "draft", status: "DRAFT" }), site({ id: "off", status: "INACTIVE" }), site({ id: "live" })];
    expect(placeClub(club("Kite Club"), pages, new Set()).activityId).toBe("live");
  });
  it("asks when the names are only alike, or when another club already took that page", () => {
    const alike = placeClub(club("Math Club"), [site({ name: "Math Team" })], new Set());
    expect(alike).toMatchObject({ activityId: null, notices: [{ id: SIMILAR_NOTICE, level: "check", activityId: "a1" }] });
    expect(placeClub(club("Kite Club"), [site()], new Set(["a1"]))).toMatchObject({ activityId: null, notices: [{ id: SIMILAR_NOTICE }] });
  });
  it("doesn't give new teachers a page that already has its own", () => {
    const placed = placeClub(club("Kite Club", { teachers: [teacher(), teacher({ name: "Ms. Patel", email: "sponsor@naperville203.org" })] }), [site({ editorEmails: ["sponsor@naperville203.org"] })], new Set());
    expect(placed.teachers.map((t) => [t.name, t.include])).toEqual([["Mr. Lee", false], ["Ms. Patel", true]]);
    expect(placed.notices).toMatchObject([{ level: "info", text: expect.stringContaining("Mr. Lee") }]);
  });
  it("only insists on a misspelled email when nobody else can edit the page", () => {
    const list = club("Kite Club", { notices: [notice({ id: "email:0" })] });
    const joined = joinExisting(list, site({ editorEmails: ["x@naperville203.org"] }));
    expect(joined.notices.find((n) => n.id === "email:0")).toMatchObject({ level: "info" });
    expect(joinExisting(list, site()).notices).toMatchObject([{ id: "email:0", level: "check" }]);
    expect(leaveExisting(joined, SCHOOL).notices).toMatchObject([{ id: "email:0", level: "check" }]);
  });
  it("doesn't ask for an editor when the page has one", () => {
    const list = { teachers: [teacher({ email: null, include: false })], notices: [notice({ id: NO_EDITOR_NOTICE })] };
    expect(joinExisting(list, site({ editorEmails: ["x@naperville203.org"] })).notices).toEqual([]);
    expect(ids(joinExisting(list, site()).notices)).toEqual([NO_EDITOR_NOTICE]);
  });
  it("points out a page that was taken down", () => {
    expect(joinExisting(club("Kite Club"), site({ status: "INACTIVE" })).notices).toMatchObject([{ level: "check", text: expect.stringContaining("inactive") }]);
  });
  it("goes back to all of the document's teachers when it is a different club after all", () => {
    const joined = joinExisting(club("Kite Club", { notices: [notice()] }), site({ status: "INACTIVE", editorEmails: ["x@naperville203.org"] }));
    expect(joined.teachers[0]!.include).toBe(false);
    const left = leaveExisting(joined, SCHOOL);
    expect(left.teachers).toEqual([teacher()]);
    expect(ids(left.notices)).toEqual(["n1"]);
  });
});

describe("choosing who can edit", () => {
  const list = (teachers: ImportTeacher[], notices: ImportNotice[] = []): TeacherList => ({ teachers, notices });
  it("uses the corrected email, ticks the teacher and closes both notes", () => {
    const wrong = teacher({ name: "Mrs. Okafor", email: null, include: false, suggestion: "mrs.okafor@naperville203.org" });
    const r = changeTeacher(list([wrong], [notice({ id: "email:0" }), notice({ id: NO_EDITOR_NOTICE }), notice()]), 0, { email: " Mrs.Okafor@naperville203.org " }, SCHOOL, false);
    expect(r).toEqual({ ok: true, teachers: [{ name: "Mrs. Okafor", title: null, email: "mrs.okafor@naperville203.org", include: true }], notices: [notice()] });
  });
  it.each([
    ["avery@stu.naperville203.org", /Only school staff addresses/],
    ["someone@gmail.com", /Only school staff addresses/],
    ["naperville203.org", /Enter an email address/],
    ["teacher@naperville203.org", /already on the list/],
  ])("refuses %s", (email, message) => {
    const both = list([teacher(), teacher({ name: "Ms. Patel", email: null, include: false })]);
    expect(changeTeacher(both, 1, { email }, SCHOOL, false)).toEqual({ ok: false, message: expect.stringMatching(message) });
    expect(addTeacher(both, { name: "X", email }, SCHOOL, false)).toEqual({ ok: false, message: expect.stringMatching(message) });
  });
  it("asks again when nobody is ticked any more, unless the page has editors", () => {
    const off = changeTeacher(list([teacher()]), 0, { include: false }, SCHOOL, false);
    expect(off.ok && ids(off.notices)).toEqual([NO_EDITOR_NOTICE]);
    const covered = changeTeacher(list([teacher()]), 0, { include: false }, SCHOOL, true);
    expect(covered.ok && covered.notices).toEqual([]);
  });
  it("keeps an answered note answered", () => {
    const answered = notice({ id: NO_EDITOR_NOTICE, done: true });
    expect(updateEditorNotice(list([teacher({ include: false })], [answered]), false)).toEqual([answered]);
  });
  it("can't tick someone without a school email, or someone who isn't there", () => {
    expect(changeTeacher(list([teacher({ email: null, include: false })]), 0, { include: true }, SCHOOL, false).ok).toBe(false);
    expect(changeTeacher(list([teacher({ email: "pat@dance.com", include: false })]), 0, { include: true }, SCHOOL, false).ok).toBe(false);
    expect(changeTeacher(list([]), 3, { include: true }, SCHOOL, false).ok).toBe(false);
  });
  it("adds a teacher the document didn't have", () => {
    const r = addTeacher(list([], [notice({ id: NO_EDITOR_NOTICE })]), { name: " Mr. Lee ", email: "Teacher@naperville203.org" }, SCHOOL, false);
    expect(r).toEqual({ ok: true, teachers: [teacher()], notices: [] });
  });
  it("puts a corrected email next to the name on the page", () => {
    const sponsors = [{ name: "Mrs. Okafor", title: "Coach" }, { name: "Mr. Lee", title: null }];
    expect(withSponsorEmail(sponsors, "mrs. okafor", "o@naperville203.org")).toEqual([{ name: "Mrs. Okafor", title: "Coach", email: "o@naperville203.org" }, sponsors[1]]);
    expect(withSponsorEmail(sponsors, "Someone else", "o@naperville203.org")).toBeNull();
  });
});

describe("what a document changes on an existing page", () => {
  const profile = Object.fromEntries(ANSWER_GROUPS.flatMap((g) => g.fields).map((f) => [f, null])) as unknown as Record<string, unknown>;
  const meeting = { recurrence_type: "WEEKLY", weekdays: [2], month_weeks: [], start_time: "15:15:00", end_time: "16:15:00", sort_order: 1 };
  const record = (over: Record<string, unknown> = {}, meetings: object[] = [meeting], events: object[] = []) =>
    ({ profile: { ...profile, schedule_notes: null, ...over }, meetings, events }) as unknown as Pick<ActivityRecord, "profile" | "meetings" | "events">;
  const answers = (over: Record<string, unknown> = {}, more: Partial<ImportAnswers> = {}): ImportAnswers =>
    ({ name: "Kite Club", activity_type_id: "t", primary_category_id: "c", additional_category_ids: [], tags: [], profile: { ...over } as ImportAnswers["profile"], meetings: [], events: [], ...more });
  const documentMeeting = { ...meeting, start_time: "15:15", end_time: "16:15" } as unknown as ImportAnswers["meetings"][number];

  it("uses the same groups as the database, and knows every question in them", () => {
    const sql = readFileSync("supabase/migrations/20261226100000_simpler_form.sql", "utf8");
    const groups = JSON.parse(/v_groups constant jsonb := '([\s\S]*?)'::jsonb/.exec(sql)![1]!);
    expect(ANSWER_GROUPS.map((g) => g.fields)).toEqual(groups);
    const known = ALL_FIELDS.filter((f) => f.target === "profile").map((f) => f.name).filter((n) => n !== "schedule_notes");
    expect(ANSWER_GROUPS.flatMap((g) => g.fields).sort()).toEqual(known.sort());
  });
  it("lists what it adds and what is different, and ignores what is the same", () => {
    const c = compareWithSite(
      record({ summary: "We fly  Kites.", service_hours: "NO", sponsors: [{ name: "Mr. Lee", title: "Sponsor" }] }),
      answers({ summary: "We fly kites.", service_hours: "YES", approx_participants: 20, sponsors: [{ name: "Mr. Lee", title: null, email: "teacher@naperville203.org" }] }, { meetings: [documentMeeting] }),
    );
    expect(c).toEqual({ adds: ["Number of members"], differs: [{ label: "Service hours", site: "No", document: "Yes" }] });
  });
  it("compares schedules in words", () => {
    const thursday = { ...documentMeeting, weekdays: [4], end_time: null };
    expect(compareWithSite(record(), answers({}, { meetings: [thursday] })).differs).toEqual([{ label: "Meeting schedule", site: "Tue 3:15–4:15 PM", document: "Thu 3:15 PM" }]);
    expect(compareWithSite(record({}, []), answers({ schedule_notes: "See the board." })).adds).toEqual(["Meeting schedule"]);
  });
  it("adds events only when there are none, and never lets the AI's guess compete with a teacher", () => {
    const event = { title: "Kite Day", starts_at: "2027-04-17T15:00:00.000Z" } as ImportAnswers["events"][number];
    expect(compareWithSite(record(), answers({}, { events: [event] })).adds).toEqual(["Events and deadlines"]);
    expect(compareWithSite(record({}, [meeting], [{ title: "kite day", starts_at: "2027-04-17T15:00:00+00:00" }]), answers({}, { events: [event] }))).toEqual({ adds: [], differs: [] });
    expect(compareWithSite(record({ team_format: "TEAM" }), answers({ team_format: "INDIVIDUAL" })).differs).toEqual([]);
  });
  it("leaves out notes about answers that won't be used", () => {
    const comparison = { adds: ["Number of members"], differs: [{ label: "Summary", site: "a", document: "b" }, { label: "Meeting schedule", site: "a", document: "b" }] };
    const notes = [notice({ id: "about", step: 2 }), notice({ id: "schedule", step: 3 }), notice({ id: "joining", step: 6 }), notice({ id: "email:0", step: 5 }), notice({ id: "names", step: 5 }), notice({ id: NOT_ON_PAGE_NOTICE, level: "info", step: 2 })];
    expect(ids(relevantNotices(notes, comparison, false))).toEqual(["joining", "email:0", NOT_ON_PAGE_NOTICE]);
    expect(ids(relevantNotices(notes, comparison, true))).toEqual(["about", "schedule", "joining", "email:0", NOT_ON_PAGE_NOTICE]);
  });
  it("knows which required answers the document has", () => {
    expect(answersRequired("meeting_schedule", answers({}, { meetings: [documentMeeting] }))).toBe(true);
    expect(answersRequired("meeting_schedule", answers())).toBe(false);
    expect(answersRequired("summary", answers({ summary: "Kites" }))).toBe(true);
    expect(answersRequired("team_format", answers())).toBe(false);
  });
});

describe("groups on the check screen", () => {
  const person = (over: Partial<TeacherView> = {}): TeacherView => ({ ...teacher(), access: "account", isStaff: true, ...over });
  const view = (over: Partial<ClubView>) => ({ status: "READY", mode: "NEW", missing: [], notices: [], comparison: null, teachers: [], ...over }) as unknown as ClubView;
  const differs = [{ label: "Summary", site: "a", document: "b" }];
  const adds = { adds: ["Travel"], differs: [] };
  it.each([
    [{}, "ready", true],
    [{ notices: [notice({ level: "info" }), notice({ done: true })] }, "ready", true],
    [{ notices: [notice()] }, "look", false],
    [{ mode: "FILL", comparison: adds }, "existing", true],
    [{ mode: "FILL", comparison: adds, notices: [notice()] }, "look", false],
    [{ mode: "FILL", comparison: { adds: [], differs } }, "same", false],
    [{ mode: "FILL", comparison: { adds: [], differs }, missing: [{ key: "x", label: "Summary", step: 2 }] }, "same", false],
    [{ mode: "FILL", comparison: { adds: [], differs }, notices: [notice({ id: "inactive" })] }, "look", false],
    [{ mode: "FILL", comparison: { adds: [], differs }, teachers: [person({ access: "editor" }), person({ include: false })] }, "same", false],
    [{ mode: "FILL", comparison: { adds: [], differs }, teachers: [person({ access: "waiting" })] }, "same", false],
    [{ mode: "FILL", comparison: { adds: [], differs }, teachers: [person()] }, "existing", true],
    [{ mode: "REPLACE", comparison: { adds: [], differs } }, "existing", true],
    [{ missing: [{ label: "Summary", step: 2 }], notices: [notice()] }, "incomplete", false],
    [{ status: "FAILED" }, "failed", false],
    [{ status: "SKIPPED" }, "skipped", false],
    [{ status: "WAITING" }, "reading", false],
    [{ status: "PUBLISHED" }, "finished", false],
  ] as [Partial<ClubView>, string, boolean][])("%j is %s", (over, group, publishable) => {
    expect(groupOf(view(over))).toBe(group);
    expect(canPublish(view(over))).toBe(publishable);
  });
  it("counts each teacher once, however many clubs they run", () => {
    const teachers = [person(), person({ email: "new@naperville203.org", access: "first-sign-in" }), person({ email: "here@naperville203.org", access: "editor" }), person({ email: "no@naperville203.org", include: false })];
    expect(countNewEditors([{ teachers }, { teachers }])).toEqual({ now: 1, later: 1 });
  });
  it("only hides a new club from the list of all clubs while its import isn't finished", () => {
    const use = (status: string, over: object = {}) => isOpenImportDraft([{ mode: "NEW", status, import: { status: "CHECKING" }, ...over }]);
    expect(["READY", "SKIPPED", "FAILED"].map((status) => use(status))).toEqual([true, true, true]);
    expect(["PUBLISHED", "HANDED_OVER"].map((status) => use(status))).toEqual([false, false]);
    expect(use("SKIPPED", { import: { status: "DONE" } })).toBe(false);
    expect(use("READY", { mode: "FILL" })).toBe(false);
    expect(isOpenImportDraft([])).toBe(false);
  });
  it("leaves out a teacher whose access is turned off", () => {
    const teachers = [person({ access: "off" })];
    expect(countNewEditors([{ teachers }])).toEqual({ now: 0, later: 0 });
    expect(hasEditor({ teachers })).toBe(false);
    expect(hasEditor({ teachers: [...teachers, person()] })).toBe(true);
  });
  it("knows if a teacher can finish the page", () => {
    expect(hasEditor({ teachers: [person()] })).toBe(true);
    expect(hasEditor({ teachers: [person({ include: false, access: "editor" })] })).toBe(true);
    expect(hasEditor({ teachers: [person({ include: false, access: "waiting" })] })).toBe(true);
    expect(hasEditor({ teachers: [person({ include: false }), person({ email: null })] })).toBe(false);
  });
});
