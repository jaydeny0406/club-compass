import { dateInput, meetingSchema, eventSchema, scheduleIssues } from "../activities/schedule.ts";
import { z } from "zod";
import { fields, choices } from "../../features/activities/fields.ts";

export type DraftBody = Record<string, unknown>;
const webUrl = z.string().max(2000).refine(value => {
  if (!value) return true;
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }
  catch { return false; }
}, "Use an https:// URL without a username or password.");
function validator(field: (typeof fields)[number]): z.ZodType {
  const optionalText = z.string().max(field.key === "short_description" ? 500 : 12000).nullable();
  switch (field.kind) {
    case "date": return dateInput;
    case "boolean": return z.boolean();
    case "number": case "integer": return (field.kind === "integer" ? z.number().int() : z.number()).min(0).max(100000).nullable();
    case "type": case "category": return z.union([z.uuid(), z.literal(""), z.null()]);
    case "categories": return z.array(z.uuid()).max(20);
    case "tags": return z.array(z.string().max(80)).max(30);
    case "links": return z.array(webUrl).max(10);
    case "multi": return z.array(z.enum(field.options! as [string,...string[]])).max(20);
    case "choice": return z.union([z.enum(choices as [string,...string[]]), z.literal(""), z.null()]);
    case "select": return z.union([z.enum(field.options! as [string,...string[]]), z.literal(""), z.null()]);
    case "url": return webUrl.nullable();
    case "email": return z.union([z.email().max(200), z.literal(""), z.null()]);
    default: return optionalText;
  }
}
export const draftSchema = z.object({...Object.fromEntries(fields.map(field => [field.key,validator(field)])),meetings:z.array(meetingSchema).max(100),events:z.array(eventSchema).max(100)}).strict();
export function emptyDraft(name="",typeId=""): DraftBody {
  return {meetings:[],events:[],...Object.fromEntries(fields.map(field => [field.key,
    field.key === "official_name" ? name : field.key === "activity_type_id" ? typeId :
    field.kind === "boolean" ? true : ["categories","tags","links","multi"].includes(field.kind) ? [] :
    ["number","integer"].includes(field.kind) ? null : ""
  ]))};
}
export function publicationIssues(body: DraftBody, timezone?: string): string[] {
  const issues = fields.filter(field => field.required && (typeof body[field.key] !== "string" || !String(body[field.key]).trim())).map(field => field.label);
  if (String(body.official_name ?? "").trim().length < 2 && !issues.includes("Official activity name")) issues.push("Official activity name");
  if (!body.official_contact_email && !String(body.contact_method ?? "").trim()) issues.push("Official contact email or contact method");
  if (!body.beginner_friendly) issues.push("Beginner friendliness");
  if (body.commitment_precision === "KNOWN" && body.weekly_hours_typical == null) issues.push("Typical weekly hours");
  if (body.commitment_precision === "VARIES" && !String(body.busy_period_notes ?? "").trim()) issues.push("Variable commitment explanation");
  if (!String(body.schedule_notes ?? "").trim()) issues.push("Schedule explanation");
  const min=body.weekly_hours_min, typical=body.weekly_hours_typical, max=body.weekly_hours_max;
  if ((typeof min==="number" && typeof typical==="number" && min>typical) ||
      (typeof typical==="number" && typeof max==="number" && typical>max) ||
      (typeof min==="number" && typeof max==="number" && min>max)) issues.push("Weekly hours must be minimum ≤ typical ≤ maximum");
  for (const key of ["weekly_hours_min","weekly_hours_typical","weekly_hours_max"]) if(typeof body[key]==="number" && body[key]>168) issues.push("Weekly hours cannot exceed 168");
  return [...new Set([...issues,...scheduleIssues(body,timezone)])];
}
