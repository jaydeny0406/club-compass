import { useState, useTransition } from "react";
import { CONNECTION_ERROR } from "@/lib/activities/errors";

type Done = { ok: true; message?: string };
type Refused = { ok: false; message: string };
export type ActionNote = { ok: boolean; message: string };

/** Runs one of the administrators' actions, and keeps what it said for a Notice. */
export function useAdminAction() {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<ActionNote | null>(null);

  function run<D extends Done>(action: () => Promise<D | Refused>, onDone?: (done: D) => void) {
    setNote(null);
    startTransition(async () => {
      const result = await action().catch((): Refused => ({ ok: false, message: CONNECTION_ERROR }));
      if (result.message) setNote({ ok: result.ok, message: result.message });
      if (result.ok) onDone?.(result);
    });
  }

  return { pending, note, setNote, run };
}
