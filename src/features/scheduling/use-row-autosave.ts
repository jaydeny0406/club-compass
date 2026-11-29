"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import type { ScheduleActionResult } from "./actions";

export type RowSaveStatus =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "incomplete"; message: string }
  | { kind: "error"; message: string };

const AUTOSAVE_DELAY_MS = 1000;

/**
 * Auto-saves one meeting or event row: after a pause in typing, it validates in the browser and,
 * once the row is complete, creates or updates it. Field errors are only shown when the person
 * presses "Done" (so half-typed rows aren't covered in red).
 */
export function useRowAutosave({
  initialId,
  read,
  validate,
  save,
}: {
  initialId: string | null;
  read: () => Record<string, unknown>;
  validate: (values: Record<string, unknown>) => Record<string, string>;
  save: (id: string | null, values: Record<string, unknown>) => Promise<ScheduleActionResult>;
}) {
  const [id, setId] = useState(initialId);
  const idRef = useRef(initialId);
  const [status, setStatus] = useState<RowSaveStatus>({ kind: "idle" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const lastErrors = useRef<Record<string, string>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const dirty = useRef(false);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (inFlight.current) await inFlight.current;
    if (!dirty.current && idRef.current) return true;

    const run = (async () => {
      const values = read();
      const problems = validate(values);
      lastErrors.current = problems;
      const first = Object.values(problems)[0];
      if (first) {
        setStatus({ kind: "incomplete", message: first });
        return false;
      }
      setStatus({ kind: "saving" });
      dirty.current = false;
      const result = await save(idRef.current, values).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      if (result.ok) {
        if (result.id) {
          idRef.current = result.id;
          setId(result.id);
        }
        setErrors({});
        setStatus({ kind: "saved" });
        return true;
      }
      dirty.current = true;
      if ("errors" in result && result.errors) lastErrors.current = result.errors;
      setStatus({ kind: "error", message: result.message });
      return false;
    })();
    inFlight.current = run;
    try {
      return await run;
    } finally {
      inFlight.current = null;
    }
  }, [read, save, validate]);

  const schedule = useCallback(() => {
    dirty.current = true;
    setStatus({ kind: "idle" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
  }, [flush]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  /** Saves now; if the row is incomplete, shows field errors. Resolves true when saved. */
  const finish = useCallback(async () => {
    const ok = await flush();
    if (!ok) setErrors(lastErrors.current);
    return ok;
  }, [flush]);

  return { id, status, errors, schedule, finish };
}

export function rowStatusText(status: RowSaveStatus): { text: string; tone: string } {
  switch (status.kind) {
    case "saving":
      return { text: "Saving…", tone: "text-ink-muted" };
    case "saved":
      return { text: "Saved", tone: "text-success" };
    case "incomplete":
      return { text: `Not saved yet: ${status.message}`, tone: "text-warning" };
    case "error":
      return { text: `Couldn't save. ${status.message}`, tone: "text-danger" };
    default:
      return { text: "Changes save automatically.", tone: "text-ink-muted" };
  }
}
