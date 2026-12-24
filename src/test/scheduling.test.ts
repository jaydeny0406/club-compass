import { addDays, isValidDateString, todayInZone, utcToZoned, zonedDateTimeToUtc } from "@/lib/dates/zoned";
import { describeMeeting, formatEventWhen, formatMonthlyPattern, formatTimeRange, formatWeekdays, lacksEndTime, summarizeMeetings } from "@/lib/activities/schedule";
import { canJoinInOctober, computeJoinStatus, octoberRange, type JoinInput } from "@/lib/activities/join-status";

describe("school timezone conversion", () => {
  it("converts Chicago wall-clock time to UTC across daylight saving", () => {
    expect(zonedDateTimeToUtc("2026-09-15", "15:30", "America/Chicago").toISOString()).toBe("2026-09-15T20:30:00.000Z"); // CDT
    expect(zonedDateTimeToUtc("2027-02-20", "07:00", "America/Chicago").toISOString()).toBe("2027-02-20T13:00:00.000Z"); // CST
  });
  it("works for other zones without code changes", () => {
    expect(zonedDateTimeToUtc("2026-12-01", "09:00", "America/Denver").toISOString()).toBe("2026-12-01T16:00:00.000Z");
    expect(zonedDateTimeToUtc("2026-12-01", "09:00", "Asia/Kolkata").toISOString()).toBe("2026-12-01T03:30:00.000Z");
  });
  it("round-trips and handles the fall-back day", () => {
    const utc = zonedDateTimeToUtc("2026-11-01", "18:00", "America/Chicago");
    expect(utcToZoned(utc, "America/Chicago")).toEqual({ date: "2026-11-01", time: "18:00" });
  });
  it("finds today in the school's zone, not the server's", () => {
    const lateNightUtc = new Date("2026-10-01T03:00:00Z"); // still Sep 30 in Chicago
    expect(todayInZone("America/Chicago", lateNightUtc)).toBe("2026-09-30");
    expect(todayInZone("UTC", lateNightUtc)).toBe("2026-10-01");
  });
  it("validates and shifts plain dates", () => {
    expect(isValidDateString("2027-02-29")).toBe(false);
    expect(isValidDateString("2028-02-29")).toBe(true);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("schedule wording", () => {
  it("formats times and days", () => {
    expect(formatTimeRange("15:30:00", "17:00:00")).toBe("3:30–5:00 PM");
    expect(formatTimeRange("11:30", "13:00")).toBe("11:30 AM–1:00 PM");
    expect(formatWeekdays([2])).toBe("Tuesdays");
    expect(formatWeekdays([5, 1, 3])).toBe("Mon, Wed, Fri");
    expect(formatWeekdays([1, 2, 3, 4, 5])).toBe("Weekdays (Mon–Fri)");
  });
  it("describes a seasonal, approximate meeting", () => {
    const d = describeMeeting({
      title: "Build sessions", recurrence_type: "WEEKLY", weekdays: [4], month_weeks: [], start_time: "15:30:00", end_time: "17:30:00",
      start_date: "2027-01-07", end_date: "2027-04-22", season: "WINTER", location: "Lab", attendance_requirement: "OPTIONAL",
      schedule_precision: "APPROXIMATE", notes: null,
    });
    expect(d.when).toBe("Thursdays · 3:30–5:30 PM");
    expect(d.dates).toBe("Winter · Jan 7 – Apr 22, 2027");
    expect(d.attendance).toBe("Optional");
    expect(d.precisionNote).toBe("Times are approximate");
  });
  it("describes a varying schedule", () => {
    const d = describeMeeting({
      title: null, recurrence_type: "VARIES", weekdays: [], month_weeks: [], start_time: null, end_time: null, start_date: null, end_date: null,
      season: null, location: null, attendance_requirement: "REQUIRED", schedule_precision: "EXACT", notes: "First Monday monthly",
    });
    expect(d.when).toBe("Schedule varies");
    expect(d.notes).toBe("First Monday monthly");
  });
  const every = { title: null, month_weeks: [] as number[], start_time: "15:15:00", end_time: "16:15:00", start_date: null, end_date: null, season: null, location: null, attendance_requirement: "VARIES", schedule_precision: "EXACT", notes: null } as const;
  it("says how often: every week, every other week or once a month", () => {
    expect(describeMeeting({ ...every, recurrence_type: "WEEKLY", weekdays: [5] })).toMatchObject({ when: "Fridays · 3:15–4:15 PM", recurrence: "Every week" });
    expect(describeMeeting({ ...every, recurrence_type: "BIWEEKLY", weekdays: [5] })).toMatchObject({ when: "Every other Friday · 3:15–4:15 PM", recurrence: null });
    expect(describeMeeting({ ...every, recurrence_type: "BIWEEKLY", weekdays: [3, 1] }).when).toBe("Every other week on Monday and Wednesday · 3:15–4:15 PM");
    expect(describeMeeting({ ...every, recurrence_type: "MONTHLY", weekdays: [3], month_weeks: [2] })).toMatchObject({ when: "Second Wednesday of the month · 3:15–4:15 PM", recurrence: null });
  });
  it.each([
    [[3], [2], "Second Wednesday of the month"],
    [[2], [3, 1], "First and third Tuesday of the month"],
    [[5], [-1], "Last Friday of the month"],
    [[4], [], "One Thursday a month"],
    [[2, 4], [], "Once a month (Tuesday or Thursday)"],
    [[], [], "Once a month"],
  ])("monthly on days %j in weeks %j is “%s”", (days, weeks, text) => {
    expect(formatMonthlyPattern(days, weeks)).toBe(text);
  });
  it("only says when it starts if nobody has given an end time", () => {
    const m = { ...every, recurrence_type: "WEEKLY", weekdays: [2], end_time: null } as const;
    expect(describeMeeting({ ...m, weekdays: [2] }).when).toBe("Tuesdays · 3:15 PM");
    expect(lacksEndTime(m)).toBe(true);
    expect(lacksEndTime({ start_time: null, end_time: null })).toBe(false);
    expect(lacksEndTime({ start_time: "15:15:00", end_time: "16:15:00" })).toBe(false);
  });
  it("keeps every-other-week and monthly meetings short on cards", () => {
    const card = (over: object) => summarizeMeetings([{ recurrence_type: "WEEKLY", weekdays: [5], month_weeks: [], start_time: "15:15:00", end_time: "16:15:00", sort_order: 1, ...over }]);
    expect(card({ recurrence_type: "BIWEEKLY" })).toBe("Every other Fri 3:15–4:15 PM");
    expect(card({ recurrence_type: "MONTHLY", weekdays: [3], month_weeks: [2], start_time: "19:00:00", end_time: null })).toBe("2nd Wed 7:00 PM");
    expect(card({ recurrence_type: "MONTHLY", weekdays: [3] })).toBe("Monthly, Wed 3:15–4:15 PM");
    expect(card({ recurrence_type: "MONTHLY", weekdays: [], start_time: null, end_time: null })).toBe("Monthly");
  });
  it("summarizes multiple meeting rows for cards", () => {
    expect(
      summarizeMeetings([
        { recurrence_type: "WEEKLY", weekdays: [3, 1], month_weeks: [], start_time: "15:30:00", end_time: "16:30:00", sort_order: 1 },
        { recurrence_type: "WEEKLY", weekdays: [6], month_weeks: [], start_time: "09:00:00", end_time: "12:00:00", sort_order: 2 },
        { recurrence_type: "VARIES", weekdays: [], month_weeks: [], start_time: null, end_time: null, sort_order: 3 },
      ]),
    ).toBe("Mon/Wed 3:30–4:30 PM; Sat 9:00 AM–12:00 PM (+1 more)");
    expect(summarizeMeetings([])).toBeNull();
  });
  it("formats events in the school's timezone", () => {
    const e = { starts_at: "2027-02-20T13:00:00Z", ends_at: "2027-02-20T23:00:00Z", all_day: false };
    expect(formatEventWhen(e, "America/Chicago")).toBe("Sat, Feb 20, 2027 · 7:00 AM–5:00 PM");
    const allDay = { starts_at: "2027-04-24T05:00:00Z", ends_at: "2027-04-26T05:00:00Z", all_day: true };
    expect(formatEventWhen(allDay, "America/Chicago")).toBe("Sat, Apr 24, 2027 – Sun, Apr 25, 2027 (all day)");
  });
});

const YEAR = { yearStart: "2026-08-12", yearEnd: "2027-05-28" };
const base = (over: Partial<JoinInput> = {}): JoinInput => ({
  joinType: "OPEN", joinAnyTime: null, signupDeadline: null, deadlines: [], ...YEAR, ...over,
});

describe("can I join now?", () => {
  it("rolling join is always open", () => {
    expect(computeJoinStatus(base({ joinAnyTime: "YES" }), "2027-03-01").state).toBe("ROLLING");
  });
  it("is open until the sign-up deadline and closed after it", () => {
    const d = base({ joinAnyTime: "NO", signupDeadline: "2026-09-18" });
    expect(computeJoinStatus(d, "2026-08-20")).toMatchObject({ state: "OPEN_NOW", detail: "Sign up by Sep 18, 2026." });
    expect(computeJoinStatus(d, "2026-09-18").state).toBe("OPEN_NOW");
    expect(computeJoinStatus(d, "2026-10-01")).toMatchObject({ state: "CLOSED", detail: "The sign-up deadline was Sep 18, 2026." });
    expect(computeJoinStatus({ ...d, joinAnyTime: "VARIES" }, "2026-10-01").state).toBe("CHECK");
  });
  it("uses tryout and deadline events when there is no sign-up deadline", () => {
    const t = base({ joinType: "TRYOUT", deadlines: [
      { type: "TRYOUT", title: "Fall tryouts", date: "2026-11-10", status: "CONFIRMED" },
      { type: "TRYOUT", title: "Cancelled tryout", date: "2026-10-01", status: "CANCELLED" },
    ] });
    expect(computeJoinStatus(t, "2026-09-01")).toMatchObject({ state: "UPCOMING", label: "Fall tryouts: Nov 10" });
    expect(computeJoinStatus(t, "2026-12-01")).toMatchObject({ state: "CLOSED", detail: "Fall tryouts was Nov 10, 2026." });
    expect(computeJoinStatus({ ...t, joinAnyTime: "VARIES" }, "2026-12-01").state).toBe("CHECK");
  });
  it("asks students to check with the sponsor when there are no dates", () => {
    expect(computeJoinStatus(base({ joinAnyTime: "NO" }), "2026-09-01").state).toBe("CHECK");
    expect(computeJoinStatus(base({ joinAnyTime: "VARIES" }), "2026-09-01").state).toBe("CHECK");
    expect(computeJoinStatus(base(), "2026-09-01").state).toBe("CHECK");
  });
  it("is closed after the school year ends", () => {
    expect(computeJoinStatus(base({ joinAnyTime: "YES" }), "2027-06-15").state).toBe("CLOSED");
  });
});

describe("can I still join in October?", () => {
  it("finds the October inside the academic year", () => {
    expect(octoberRange("2026-08-12", "2027-05-28")).toEqual({ start: "2026-10-01", end: "2026-10-31" });
    expect(octoberRange("2027-01-10", "2027-12-10")).toEqual({ start: "2027-10-01", end: "2027-10-31" });
    expect(octoberRange("2027-01-10", "2027-06-10")).toBeNull();
  });
  it("answers yes for rolling join and for sign-up deadlines in or after October", () => {
    expect(canJoinInOctober(base({ joinAnyTime: "YES" }))?.answer).toBe("YES");
    expect(canJoinInOctober(base({ signupDeadline: "2026-10-05" }))).toEqual({ answer: "YES", text: "Yes. Sign up by Oct 5, 2026." });
  });
  it("answers no when the deadline or tryouts are over before October", () => {
    expect(canJoinInOctober(base({ signupDeadline: "2026-09-18" }))).toEqual({ answer: "NO", text: "No. The sign-up deadline is Sep 18, 2026." });
    expect(canJoinInOctober(base({ deadlines: [{ type: "TRYOUT", title: "", date: "2026-09-15", status: "CONFIRMED" }] }))?.text).toBe("No. Tryout was Sep 15, 2026.");
  });
  it("answers maybe when staff say joining varies, even after a deadline", () => {
    expect(canJoinInOctober(base({ signupDeadline: "2026-09-18", joinAnyTime: "VARIES" }))?.answer).toBe("MAYBE");
    expect(canJoinInOctober(base({ joinAnyTime: "VARIES" }))?.answer).toBe("MAYBE");
    expect(canJoinInOctober(base({ joinAnyTime: "NO" }))?.answer).toBe("MAYBE");
  });
  it("answers unknown when staff didn't answer", () => {
    expect(canJoinInOctober(base())?.answer).toBe("UNKNOWN");
  });
});
