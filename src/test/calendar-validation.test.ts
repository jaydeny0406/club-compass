import { calendarSettingsSchema, dayOffSchema, personalEventSchema, schoolHoursSchema } from "@/lib/validation/calendar";
import { issuesToErrors } from "@/lib/validation/schedule";
import type { z } from "zod";

const errorsOf = (schema: z.ZodType, values: unknown) => {
  const result = schema.safeParse(values);
  return result.success ? {} : issuesToErrors(result.error.issues);
};

describe("an event on the calendar", () => {
  const work = { title: " Work  at the café ", kind: "WORK", date: "2027-01-18", start_time: "17:00", end_time: "19:00", repeats: "yes", weekdays: ["5", "1", "3", "1"], until: "", location: "" };
  const errors = (over: Record<string, unknown>) => errorsOf(personalEventSchema, { ...work, ...over });

  it("is tidied up", () => {
    expect(personalEventSchema.parse(work)).toEqual({
      title: "Work at the café", kind: "WORK", start_date: "2027-01-18", start_time: "17:00", end_time: "19:00", weekdays: [1, 3, 5], end_date: null, skipped_dates: [], location: null,
    });
    // Leftovers from the repeat questions don't count for something that happens once.
    const leftovers = { until: "2027-02-01", skipped: ["2027-01-20"] };
    expect(personalEventSchema.parse({ ...work, ...leftovers })).toMatchObject({ end_date: "2027-02-01", skipped_dates: ["2027-01-20"] });
    expect(personalEventSchema.parse({ ...work, ...leftovers, repeats: "no" })).toMatchObject({ weekdays: [], end_date: null, skipped_dates: [] });
  });
  it("shows everything that is missing at once", () => {
    expect(errorsOf(personalEventSchema, { repeats: "yes" })).toEqual({
      title: "Enter a title.", kind: "Choose what kind it is.", date: "Choose the day.", start_time: "Choose when it starts.",
      end_time: "Choose when it ends.", weekdays: "Choose at least one day.",
    });
  });
  it("ends after it starts, or at midnight", () => {
    const message = { end_time: "It has to end after it starts, at 12:00 AM at the latest." };
    expect([errors({ end_time: "17:00" }), errors({ end_time: "16:55" }), errors({ end_time: "00:05" }), errors({ end_time: "00:00" })]).toEqual([message, message, message, {}]);
    expect(errors({ start_time: "17:02" })).toEqual({ start_time: "Choose a time in 5-minute steps." });
  });
  it("needs real days, and a last day that makes sense", () => {
    expect(errors({ date: "2027-02-30" })).toEqual({ date: "Enter a valid date." });
    expect(errors({ date: "0027-01-18" })).toEqual({ date: "Enter a valid date." });
    expect(errors({ until: "2027-01-17" })).toEqual({ until: "The last day can’t be before the first day." });
    expect(errors({ weekdays: ["5"], until: "2027-01-21" })).toEqual({ until: "None of the days you chose is before this date." });
    expect(errors({ weekdays: ["5"], until: "2027-01-22" })).toEqual({});
  });
  it("has a kind from the list and a title that fits", () => {
    expect(errors({ kind: "LESSONS" })).toEqual({ kind: "Choose what kind it is." });
    expect(errors({ title: "x".repeat(81) })).toEqual({ title: "Keep this under 80 characters." });
    expect(errors({ location: "x".repeat(121) })).toEqual({ location: "Keep this under 120 characters." });
  });
});

describe("what a student switches off", () => {
  it("can be any club, also one of the demo clubs with a made-up id", () => {
    const settings = { showSchool: false, hiddenClubs: ["5545738b-b568-43a5-a894-09de55a6a935", "00000000-0000-4000-c000-000000000101"] };
    expect(calendarSettingsSchema.parse(settings)).toEqual(settings);
    for (const hiddenClubs of [["robotics"], [7], [null], "all", undefined]) expect(calendarSettingsSchema.safeParse({ ...settings, hiddenClubs }).success).toBe(false);
  });
});

describe("the school's hours", () => {
  const hours = { weekdays: ["1", "3"], open: "yes", start_time: "07:45", end_time: "15:10" };
  it("are the same for the chosen days, or no school", () => {
    expect(schoolHoursSchema.parse(hours)).toEqual({ weekdays: [1, 3], hours: { start_time: "07:45", end_time: "15:10" } });
    expect(schoolHoursSchema.parse({ weekdays: ["5"], open: "no" })).toEqual({ weekdays: [5], hours: null });
  });
  it("need a day, a start and a later end", () => {
    expect(errorsOf(schoolHoursSchema, { open: "yes" })).toEqual({ weekdays: "Choose at least one day.", start_time: "Choose when school starts.", end_time: "Choose when school ends." });
    expect(errorsOf(schoolHoursSchema, { ...hours, end_time: "07:45" })).toEqual({ end_time: "School has to end after it starts." });
    expect(schoolHoursSchema.safeParse({ ...hours, weekdays: ["6"] }).success).toBe(false);
  });
});

describe("a day off", () => {
  const monday = { name: "MLK Day", first_date: "2027-01-18", last_date: "" };
  it("is one day, or several", () => {
    expect(dayOffSchema.parse(monday)).toEqual({ name: "MLK Day", first_date: "2027-01-18", last_date: "2027-01-18" });
    expect(dayOffSchema.parse({ ...monday, last_date: "2027-01-22" }).last_date).toBe("2027-01-22");
  });
  it("needs a name and days in order", () => {
    expect(errorsOf(dayOffSchema, {})).toEqual({ name: "Enter a name, such as Winter break.", first_date: "Choose the day." });
    expect(errorsOf(dayOffSchema, { ...monday, last_date: "2027-01-17" })).toEqual({ last_date: "The last day can’t be before the first day." });
    expect(errorsOf(dayOffSchema, { ...monday, last_date: "2072-01-17" })).toEqual({ last_date: "That is more than a year. Check the dates." });
  });
});
