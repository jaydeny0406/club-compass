// Building blocks for form validation. Forms send text; an optional answer left empty becomes null.
import { z } from "zod";
import { isOnTimeStep } from "@/lib/dates/time-step";
import { isValidDateString, isValidTimeString } from "@/lib/dates/zoned";

/** Every id on this site is a UUID. */
export const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** One line of text: no line breaks or invisible control characters, and single spaces. */
export const oneLine = (v: unknown) => (typeof v === "string" ? v.replace(/[\s\p{Cc}]+/gu, " ").trim() : "");

/** Repeated form values as a list, also when there is only one or none. */
export const asList = (v: unknown) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);

/** One of a few fixed answers. Unlike z.enum, a missing one doesn't keep the other mistakes in the form from showing. */
export const choice = <T extends string>(values: readonly T[], message: string) =>
  z.preprocess((v) => (typeof v === "string" ? v : ""), z.string()).refine((v): v is T => (values as readonly string[]).includes(v), message) as unknown as z.ZodType<T>;

export const optionalDate = z
  .preprocess(trimmed, z.string())
  .refine((v) => v === "" || isValidDateString(v), "Enter a valid date.")
  .transform((v) => (v === "" ? null : v));

export const optionalTime = z
  .preprocess(trimmed, z.string())
  .refine((v) => v === "" || (isValidTimeString(v) && isOnTimeStep(v)), "Choose a time in 5-minute steps.")
  .transform((v) => (v === "" ? null : v.slice(0, 5)));
