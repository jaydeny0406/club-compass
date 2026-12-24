import { eventSchema, meetingSchema, meetingWithoutEndSchema } from "@/lib/validation/schedule";
import { eventLastLocalDate, upcomingEvents } from "@/lib/activities/schedule";

const TZ = "America/Chicago";
const errorsOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

describe("meeting validation", () => {
  const base = { recurrence_type: "WEEKLY", attendance_requirement: "REQUIRED", schedule_precision: "EXACT" };

  it("requires days and times for a regular meeting", () => {
    const r = meetingSchema.safeParse(base);
    expect(r.success).toBe(false);
    expect(Object.keys(errorsOf(r)).sort()).toEqual(["end_time", "start_time", "weekdays"]);
  });
  it("rejects an end time before the start time and dates out of order", () => {
    const r = meetingSchema.safeParse({ ...base, weekdays: ["2"], start_time: "17:00", end_time: "15:30", start_date: "2027-01-10", end_date: "2027-01-01" });
    expect(errorsOf(r)).toMatchObject({ end_time: "End time must be after the start time.", end_date: "The last date can't be before the first date." });
  });
  it("cleans up a valid meeting", () => {
    const r = meetingSchema.safeParse({ ...base, title: "  Practice ", weekdays: ["3", "1", "3"], start_time: "15:30", end_time: "17:00", season: "" });
    expect(r.success && r.data).toMatchObject({ title: "Practice", weekdays: [1, 3], start_time: "15:30", season: null, location: null });
  });
  it("requires notes for a varying schedule and drops stray days and times", () => {
    expect(errorsOf(meetingSchema.safeParse({ ...base, recurrence_type: "VARIES" }))).toHaveProperty("notes");
    const r = meetingSchema.safeParse({ ...base, recurrence_type: "VARIES", notes: "First Monday", weekdays: ["1"], start_time: "15:00", end_time: "16:00" });
    expect(r.success && r.data).toMatchObject({ weekdays: [], start_time: null, end_time: null });
  });
  it("lets a meeting from a document be saved without an end time, but not a new one", () => {
    const m = { ...base, weekdays: ["2"], start_time: "15:15", end_time: "" };
    expect(errorsOf(meetingSchema.safeParse(m))).toEqual({ end_time: "Choose an end time." });
    const r = meetingWithoutEndSchema.safeParse(m);
    expect(r.success && r.data).toMatchObject({ start_time: "15:15", end_time: null });
    expect(errorsOf(meetingWithoutEndSchema.safeParse({ ...m, start_time: "" }))).toHaveProperty("start_time");
  });
  it("takes the week of the month for a monthly meeting, or an explanation instead of a day", () => {
    const monthly = { ...base, recurrence_type: "MONTHLY" };
    const r = meetingSchema.safeParse({ ...monthly, weekdays: ["3"], month_weeks: ["-1", "2"], start_time: "19:00", end_time: "20:00" });
    expect(r.success && r.data).toMatchObject({ weekdays: [3], month_weeks: [2, -1] });
    expect(errorsOf(meetingSchema.safeParse(monthly))).toMatchObject({ weekdays: "Choose a day, or explain it in the notes." });
    expect(meetingSchema.safeParse({ ...monthly, notes: "The date is announced each month." }).success).toBe(true);
    // Which week doesn't apply to a weekly meeting, so it is dropped.
    const weekly = meetingSchema.safeParse({ ...base, weekdays: ["3"], month_weeks: ["2"], start_time: "15:00", end_time: "16:00" });
    expect(weekly.success && weekly.data.month_weeks).toEqual([]);
  });
  it("only accepts times in 5-minute steps", () => {
    const at = (start_time: string) => meetingSchema.safeParse({ ...base, weekdays: ["2"], start_time, end_time: "17:00" });
    expect(at("15:35").success).toBe(true);
    expect(errorsOf(at("15:32"))).toMatchObject({ start_time: "Choose a time in 5-minute steps." });
    expect(at("15:30:30").success).toBe(false);
  });
  it("rejects unknown option values", () => {
    expect(meetingSchema.safeParse({ ...base, recurrence_type: "HOURLY" }).success).toBe(false);
    expect(meetingSchema.safeParse({ ...base, weekdays: ["8"], start_time: "15:00", end_time: "16:00" }).success).toBe(false);
  });
});

describe("event validation", () => {
  const base = { title: "Game", event_type: "GAME", date: "2027-01-16", attendance_requirement: "REQUIRED", event_status: "CONFIRMED" };

  it("needs a start time unless the event is all day (and does not crash without one)", () => {
    const r = eventSchema(TZ).safeParse(base);
    expect(r.success).toBe(false);
    expect(errorsOf(r)).toHaveProperty("start_time");
  });
  it("converts local school times to UTC", () => {
    const r = eventSchema(TZ).safeParse({ ...base, start_time: "08:00", end_time: "16:00" });
    expect(r.success && r.data).toMatchObject({ starts_at: "2027-01-16T14:00:00.000Z", ends_at: "2027-01-16T22:00:00.000Z", all_day: false });
  });
  it("stores all-day and multi-day events as whole local days", () => {
    const r = eventSchema(TZ).safeParse({ ...base, all_day: "on", end_date: "2027-01-17" });
    expect(r.success && r.data).toMatchObject({ starts_at: "2027-01-16T06:00:00.000Z", ends_at: "2027-01-18T06:00:00.000Z", all_day: true });
  });
  it("rejects end before start and bad links", () => {
    expect(errorsOf(eventSchema(TZ).safeParse({ ...base, start_time: "10:00", end_time: "09:00" }))).toHaveProperty("end_time");
    expect(errorsOf(eventSchema(TZ).safeParse({ ...base, start_time: "10:00", end_date: "2027-01-15" }))).toHaveProperty("end_date");
    expect(errorsOf(eventSchema(TZ).safeParse({ ...base, start_time: "10:00", external_url: "javascript:alert(1)" }))).toHaveProperty("external_url");
  });
  it("requires a title and a real date", () => {
    expect(Object.keys(errorsOf(eventSchema(TZ).safeParse({ ...base, title: " ", date: "2027-02-30", start_time: "10:00" }))).sort()).toEqual(["date", "title"]);
  });
});

describe("upcoming events", () => {
  const allDay = { starts_at: "2027-04-24T05:00:00Z", ends_at: "2027-04-25T05:00:00Z", all_day: true };
  const timed = { starts_at: "2027-02-20T13:00:00Z", ends_at: "2027-02-20T23:00:00Z", all_day: false };

  it("treats an all-day event as over the day after it", () => {
    expect(eventLastLocalDate(allDay, TZ)).toBe("2027-04-24");
    expect(upcomingEvents([allDay], TZ, "2027-04-24")).toHaveLength(1);
    expect(upcomingEvents([allDay], TZ, "2027-04-25")).toHaveLength(0);
  });
  it("keeps a timed event upcoming through its day", () => {
    expect(upcomingEvents([timed], TZ, "2027-02-20")).toHaveLength(1);
    expect(upcomingEvents([timed], TZ, "2027-02-21")).toHaveLength(0);
  });
});
