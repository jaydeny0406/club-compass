import { formatWeeklyHours, weeklyHours } from "@/lib/activities/weekly-hours";
import type { Meeting } from "@/lib/activities/schedule";

const YEAR = { startDate: "2026-08-12", endDate: "2027-05-28" };

/** Tuesdays 3:30–5:00 PM all year, unless the test says otherwise. */
const meeting = (over: Partial<Meeting> = {}): Meeting =>
  ({
    recurrence_type: "WEEKLY", weekdays: [2], month_weeks: [], start_time: "15:30:00", end_time: "17:00:00",
    start_date: YEAR.startDate, end_date: YEAR.endDate, season: null, ...over,
  }) as Meeting;
const hours = (...meetings: Partial<Meeting>[]) => formatWeeklyHours(meetings.map(meeting), YEAR);

describe("hours per week, worked out from the meeting times", () => {
  it("shows one number when the schedule is the same all year", () => {
    expect(hours({})).toBe("About 1.5 hrs/week");
    expect(hours({ end_time: "16:30:00" })).toBe("About 1 hr/week");
    expect(hours({ weekdays: [1, 3, 5], start_time: "15:15:00", end_time: "17:45:00" })).toBe("About 7.5 hrs/week");
    expect(hours({}, { weekdays: [4], start_time: "18:00:00", end_time: "20:00:00" })).toBe("About 3.5 hrs/week");
  });

  it("shows the lightest and busiest weeks when it changes during the year", () => {
    // The example from the product owner: practice all year, build sessions from January to April.
    const practice = { start_date: "2026-09-08", end_date: "2027-04-24" };
    const build = { weekdays: [4], start_time: "15:30:00", end_time: "17:30:00", start_date: "2027-01-07", end_date: "2027-04-22" };
    expect(hours(practice, build)).toBe("1.5–3.5 hrs/week");
    expect(weeklyHours([meeting(practice), meeting(build)], YEAR)).toEqual({ min: 1.5, max: 3.5, partial: false });
  });

  it("doesn't count weeks when the club isn't meeting as light weeks", () => {
    expect(hours({ start_date: "2026-11-05", end_date: "2027-02-25" })).toBe("About 1.5 hrs/week");
    // Fall and spring with a break between them, and the same hours in both.
    expect(hours({ end_date: "2026-11-01" }, { weekdays: [3], start_date: "2027-03-01" })).toBe("About 1.5 hrs/week");
  });

  it("ignores a light stretch of less than four weeks, such as one meeting starting later", () => {
    expect(hours({}, { weekdays: [4], start_date: "2026-09-01" })).toBe("About 3 hrs/week");
    expect(hours({}, { weekdays: [4], start_date: "2026-09-09" })).toBe("1.5–3 hrs/week");
  });

  it("uses the season when nobody changed the school year's dates", () => {
    expect(hours({}, { weekdays: [3], season: "FALL" })).toBe("1.5–3 hrs/week");
    expect(hours({ season: "FALL" }, { weekdays: [3], season: "SPRING", start_date: null, end_date: null })).toBe("About 1.5 hrs/week");
    expect(hours({}, { weekdays: [3], season: "YEAR_ROUND" })).toBe("About 3 hrs/week");
    // Its own dates say more than the season.
    expect(hours({}, { weekdays: [3], season: "WINTER", start_date: "2026-08-12", end_date: "2027-05-01" })).toBe("About 3 hrs/week");
  });

  it("averages meetings that aren't every week", () => {
    expect(hours({ recurrence_type: "BIWEEKLY", start_time: "15:00:00", end_time: "17:00:00" })).toBe("About 1 hr/week");
    // Once a month for an hour is a few minutes a week.
    expect(hours({ recurrence_type: "MONTHLY", month_weeks: [2], end_time: "16:30:00" })).toBe("Under 1 hr/week");
    // Without a chosen week it is once a month, whichever of the days that is.
    expect(hours({ recurrence_type: "MONTHLY", weekdays: [2, 4], start_time: "08:00:00", end_time: "14:30:00" })).toBe("About 1.5 hrs/week");
    expect(hours({ recurrence_type: "MONTHLY", weekdays: [2], month_weeks: [1, 3], start_time: "08:00:00", end_time: "14:30:00" })).toBe("About 3 hrs/week");
    expect(hours({ recurrence_type: "MONTHLY", month_weeks: [2], end_time: "16:30:00" }, { weekdays: [4], season: "WINTER" })).toBe("Up to 1.5 hrs/week");
  });

  it("says so when some meetings can't be counted", () => {
    expect(hours({}, { weekdays: [4], end_time: null })).toBe("At least 1.5 hrs/week");
    expect(hours({}, { recurrence_type: "VARIES", weekdays: [], start_time: null, end_time: null })).toBe("At least 1.5 hrs/week");
    expect(hours({ end_time: null })).toBe("Not provided");
    expect(hours({ recurrence_type: "VARIES", weekdays: [], start_time: null, end_time: null })).toBe("Varies");
    expect(hours()).toBe("Not provided");
    expect(weeklyHours([], YEAR)).toBeNull();
  });
});
