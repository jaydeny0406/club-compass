// Validation for the administrators' tools. The database checks the same rules once more.
import { z } from "zod";
import { CATEGORY_COLOR_KEYS } from "@/lib/activities/catalog";
import { isCalendarDay } from "@/lib/calendar/week";
import { addDays } from "@/lib/dates/zoned";
import { choice, oneLine } from "./fields";

const name = (max: number) => z.preprocess(oneLine, z.string().min(2, "Enter a name.").max(max, `Keep this under ${max} characters.`));
const day = (message: string) => z.preprocess(oneLine, z.string().min(1, message)).refine((v) => v === "" || isCalendarDay(v), "Enter a valid date.");
const yes = z.preprocess((v) => v === "yes", z.boolean());

export const categorySchema = z.object({ name: name(60), color_key: choice(CATEGORY_COLOR_KEYS, "Choose a color.") });
export const formatSchema = z.object({ name: name(60) });

export const schoolYearSchema = z
  .object({ first_day: day("Enter the first day of school."), last_day: day("Enter the last day of school.") })
  .superRefine((y, ctx) => {
    if (!isCalendarDay(y.first_day) || !isCalendarDay(y.last_day)) return;
    const refuse = (message: string) => ctx.addIssue({ code: "custom", path: ["last_day"], message });
    if (y.last_day <= y.first_day) refuse("The last day has to be after the first day.");
    else if (y.last_day > addDays(y.first_day, 400)) refuse("That is longer than a school year. Check the year of both dates.");
  });

export const schoolSettingsSchema = z
  .object({ name: name(120), staff_add: yes, review: yes })
  .transform((s) => ({ name: s.name, staff_can_create_activities: s.staff_add, require_review: s.review }));
