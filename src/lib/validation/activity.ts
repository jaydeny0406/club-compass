// Zod validation for the staff questionnaire. Schemas are built from the field definitions in
// src/lib/activities/questionnaire.ts so the UI and the server always agree.
//
// Draft saves validate shape only: every field may be empty so partial work always saves.
// "Required to publish" is checked separately (completeness.ts) and again by the database.
import { z } from "zod";
import { STEPS, type FieldDef, type StepDef } from "@/lib/activities/questionnaire";
import { PERSON_EMAIL_MAX, PERSON_NAME_MAX, PERSON_TITLE_MAX, type Person, type PersonInput } from "@/lib/activities/people";

/** What a form holds: strings for inputs, string arrays for checkbox groups, rows for people. */
export type FormValue = string | string[] | PersonInput[];
export type FormValues = Record<string, FormValue>;
export type ParsedValue = string | number | string[] | Person[] | null;

export type DynamicOptions = { activityTypeIds: string[]; categoryIds: string[] };

const URL_PATTERN = /^https?:\/\/[^\s/$.?#][^\s]*$/i;
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const asText = (v: unknown) => (typeof v === "string" ? v.replace(/\s+$/u, "").replace(/^\s+/u, "") : v == null ? "" : String(v));
const emptyToNull = (v: string) => (v === "" ? null : v);

/** Whitespace-separated words, the same rule the database uses for the summary. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/u).length;
}

function allowedValues(field: FieldDef, dynamic: DynamicOptions): string[] | null {
  if (field.optionsFrom === "activityTypes") return dynamic.activityTypeIds;
  if (field.optionsFrom === "categories") return dynamic.categoryIds;
  if (field.options) return field.options.map((o) => o.value);
  return null;
}

function peopleSchema(field: FieldDef): z.ZodType<ParsedValue> {
  const maxItems = field.maxItems ?? 10;
  const withEmail = field.person?.email ?? false;
  return z
    .preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.unknown()))
    .transform((items, ctx) => {
      const people: Person[] = [];
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const row = item as Record<string, unknown>;
        const name = asText(row.name);
        const title = asText(row.title);
        const email = withEmail ? asText(row.email).toLowerCase() : "";
        if (!name && !title && !email) continue; // an empty box is ignored
        if (!name) {
          ctx.addIssue({ code: "custom", message: `Add a name in every box that has a title${withEmail ? " or an email" : ""}.` });
          return z.NEVER;
        }
        if (name.length > PERSON_NAME_MAX || title.length > PERSON_TITLE_MAX) {
          ctx.addIssue({ code: "custom", message: `Keep each name and title under ${PERSON_NAME_MAX} characters.` });
          return z.NEVER;
        }
        if (email && (email.length > PERSON_EMAIL_MAX || !EMAIL_PATTERN.test(email))) {
          ctx.addIssue({ code: "custom", message: "Enter email addresses like name@school.org." });
          return z.NEVER;
        }
        people.push({ name, title: title || null, ...(email ? { email } : {}) });
      }
      if (people.length > maxItems) {
        ctx.addIssue({ code: "custom", message: `Add up to ${maxItems} people.` });
        return z.NEVER;
      }
      return people;
    });
}

export function fieldSchema(field: FieldDef, dynamic: DynamicOptions): z.ZodType<ParsedValue> {
  const tooLong = field.maxLength ? `Keep this under ${field.maxLength} characters.` : "";
  switch (field.kind) {
    case "text":
    case "textarea": {
      const max = field.maxLength ?? 5000;
      const maxWords = field.maxWords;
      return z
        .preprocess(asText, z.string().max(max, tooLong || `Keep this under ${max} characters.`))
        .refine((v) => !maxWords || countWords(v) <= maxWords, `Keep this to ${maxWords} words or fewer.`)
        .transform(emptyToNull);
    }
    case "email":
      return z
        .preprocess(asText, z.string().max(254))
        .transform((v) => emptyToNull(v.toLowerCase()))
        .refine((v) => v === null || EMAIL_PATTERN.test(v), "Enter an email address like name@school.org.");
    case "url":
      return z
        .preprocess(asText, z.string().max(500, "That link is too long."))
        .transform(emptyToNull)
        .refine((v) => v === null || URL_PATTERN.test(v), "Enter a full link starting with https://");
    case "date":
      return z
        .preprocess(asText, z.string())
        .transform(emptyToNull)
        .refine((v) => v === null || (DATE_PATTERN.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))), "Enter a valid date.");
    case "number": {
      const decimals = field.decimals ?? 0;
      return z
        .preprocess((v) => asText(v), z.string())
        .transform((v, ctx) => {
          if (v === "") return null;
          const n = Number(v);
          if (!Number.isFinite(n)) {
            ctx.addIssue({ code: "custom", message: "Enter a number." });
            return z.NEVER;
          }
          if (decimals === 0 && !Number.isInteger(n)) {
            ctx.addIssue({ code: "custom", message: "Enter a whole number." });
            return z.NEVER;
          }
          if (field.min !== undefined && n < field.min) {
            ctx.addIssue({ code: "custom", message: `Enter ${field.min} or more.` });
            return z.NEVER;
          }
          if (field.max !== undefined && n > field.max) {
            ctx.addIssue({ code: "custom", message: `Enter ${field.max} or less.` });
            return z.NEVER;
          }
          const factor = 10 ** decimals;
          return Math.round(n * factor) / factor;
        });
    }
    case "radio":
    case "select": {
      const allowed = allowedValues(field, dynamic);
      return z
        .preprocess(asText, z.string())
        .transform(emptyToNull)
        .refine((v) => v === null || !allowed || allowed.includes(v), "Choose one of the options.");
    }
    case "checkboxes": {
      const allowed = allowedValues(field, dynamic);
      return z
        .preprocess((v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]), z.array(z.string()))
        .transform((values) => Array.from(new Set(values)))
        .refine((values) => !allowed || values.every((v) => allowed.includes(v)), "Choose from the listed options.")
        .refine((values) => !field.maxItems || values.length <= field.maxItems, `Choose up to ${field.maxItems}.`);
    }
    case "lines":
      return z
        .preprocess(asText, z.string())
        .transform((v) => v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))
        .refine((items) => !field.maxItems || items.length <= field.maxItems, `Add up to ${field.maxItems} links.`)
        .refine((items) => items.every((s) => URL_PATTERN.test(s) && s.length <= 500), "Each line must be a full link starting with https://");
    case "tags":
      return z
        .preprocess(asText, z.string())
        .transform((v) =>
          Array.from(
            new Set(
              v
                .split(",")
                .map((s) => s.trim().toLowerCase().replace(/\s+/g, " "))
                .filter(Boolean),
            ),
          ),
        )
        .refine((items) => !field.maxItems || items.length <= field.maxItems, `Use up to ${field.maxItems} keywords.`)
        .refine((items) => items.every((s) => s.length <= (field.maxLength ?? 30)), `Keep each keyword under ${field.maxLength ?? 30} characters.`);
    case "people":
      return peopleSchema(field);
  }
}

export function stepSchema(step: StepDef, dynamic: DynamicOptions) {
  const shape: Record<string, z.ZodType<ParsedValue>> = {};
  for (const field of step.fields) shape[field.name] = fieldSchema(field, dynamic);
  let schema = z.object(shape);

  if (step.slug === "time") {
    schema = schema.superRefine((v, ctx) => {
      const typical = v.weekly_hours_typical as number | null;
      const max = v.weekly_hours_max as number | null;
      if (typical !== null && max !== null && typical > max) {
        ctx.addIssue({ code: "custom", path: ["weekly_hours_max"], message: "Busiest weeks can't be less than a typical week." });
      }
    }) as unknown as typeof schema;
  }
  if (step.slug === "identity") {
    schema = schema.superRefine((v, ctx) => {
      const name = v.name as string | null;
      if (!name || name.length < 2) ctx.addIssue({ code: "custom", path: ["name"], message: "Enter the activity name." });
      if (!v.activity_type_id) ctx.addIssue({ code: "custom", path: ["activity_type_id"], message: "Choose a format." });
      if (!v.primary_category_id) ctx.addIssue({ code: "custom", path: ["primary_category_id"], message: "Choose a main category." });
    }) as unknown as typeof schema;
  }
  return schema;
}

export type StepParseResult =
  | { ok: true; data: Record<string, ParsedValue> }
  | { ok: false; errors: Record<string, string> };

export function parseStep(step: StepDef, raw: Record<string, unknown>, dynamic: DynamicOptions): StepParseResult {
  // Only consider fields that belong to the step; ignore anything else the client sent.
  const picked: Record<string, unknown> = {};
  for (const field of step.fields) picked[field.name] = raw[field.name];
  const result = stepSchema(step, dynamic).safeParse(picked);
  if (result.success) return { ok: true, data: result.data as Record<string, ParsedValue> };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "_form");
    errors[key] ??= issue.message;
  }
  return { ok: false, errors };
}

/** Splits parsed step values into the rows they update. */
export function splitForDatabase(step: StepDef, data: Record<string, ParsedValue>) {
  const activity: Record<string, ParsedValue> = {};
  const profile: Record<string, ParsedValue> = {};
  let categories: { primary: string | null; additional: string[] } | null = null;

  for (const field of step.fields) {
    const value = data[field.name] ?? null;
    if (field.target === "activity") activity[field.name] = value;
    else if (field.target === "profile") profile[field.name] = field.kind === "people" ? (value ?? []) : value;
    else {
      categories ??= { primary: null, additional: [] };
      if (field.name === "primary_category_id") categories.primary = (value as string | null) ?? null;
      if (field.name === "additional_category_ids") categories.additional = (value as string[] | null) ?? [];
    }
  }
  // Hidden dependent fields are cleared so stale answers don't linger.
  for (const field of step.fields) {
    if (field.showWhen && field.target === "profile") {
      const controller = data[field.showWhen.field];
      if (typeof controller !== "string" || !field.showWhen.in.includes(controller)) profile[field.name] = null;
    }
  }
  return { activity, profile, categories };
}

/** Every field of every form step, used to validate a whole profile at once. */
export const FORM_STEPS = STEPS.filter((s) => s.kind === "form");
