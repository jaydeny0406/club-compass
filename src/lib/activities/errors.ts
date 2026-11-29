import { fieldByMissingKey } from "./questionnaire";

/** Shown when a server action could not be reached (offline, server restarting). */
export const CONNECTION_ERROR = "We couldn't reach the server. Check your connection and try again.";

type DbError = { code?: string; message?: string; hint?: string | null } | null | undefined;

/** Turns a Postgres/PostgREST error into teacher-friendly language (no database terms). */
export function describeDatabaseError(error: DbError): string {
  if (!error) return "Something went wrong. Please try again.";
  if (error.hint === "missing_required_fields" || /required information is missing/i.test(error.message ?? "")) {
    const keys = (error.message ?? "").split(":").slice(1).join(":").split(",").map((s) => s.trim()).filter(Boolean);
    const labels = keys.map((k) => fieldByMissingKey(k)?.field.label ?? EXTRA_LABELS[k] ?? k);
    return labels.length
      ? `Some required answers are still missing: ${labels.join("; ")}.`
      : "Some required answers are still missing.";
  }
  if (error.code === "42501") {
    // Our own guard messages are already written for people.
    if (error.message && !/permission denied|row-level security/i.test(error.message)) return error.message;
    return "You don't have permission to make that change.";
  }
  if (error.code === "23514" || error.code === "P0001") {
    if (error.message && !/violates check constraint/i.test(error.message)) return error.message;
    return "One of the answers isn't valid. Please check the form.";
  }
  if (error.code === "23505") return "That name or link is already used by another activity.";
  if (error.code === "23503") return "One of the choices is no longer available. Refresh the page and try again.";
  return "Something went wrong while saving. Please try again.";
}

const EXTRA_LABELS: Record<string, string> = {
  meeting_schedule: "Meeting schedule (add at least one meeting time, or explain that it varies)",
};
