import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFocusAfter } from "@/components/forms/use-focus-after";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import type { ScheduleActionResult } from "./actions";

type Kind = "meeting" | "event";
type Action = () => Promise<ScheduleActionResult>;
/** Sends what the form of a row says. The row is null for a new one that isn't saved yet. */
export type SendRow = (row: string | null, action: Action) => Promise<ScheduleActionResult>;

export const addButtonId = (kind: Kind) => `add-${kind}`;
export const editButtonId = (kind: Kind, row: string) => `edit-${kind}-${row}`;
export const headingId = (kind: Kind, row: string) => `${kind}-form-${row}`;

/**
 * For a list of meetings or events, where one row at a time is open as a form, or "new" for one that isn't
 * in the list yet. The forms save by themselves.
 *
 * An action gives its answer first, and the list that shows it comes a moment later. A form that is opened
 * in between would start with the old answers, and its next change would save those again. So a form closes
 * together with the new list, and a row that someone left for another one can't be opened until then.
 */
export function useOpenRow(kind: Kind, first: string | null = null) {
  const router = useRouter();
  const focusAfter = useFocusAfter();
  const [editing, setEditing] = useState(first);
  /** Its form closes as soon as the list shows what was saved in it. */
  const [closing, setClosing] = useState<string | null>(null);
  /** Id given to the "new" row once it saves, so it isn't also listed while its form is open. */
  const [newRowId, setNewRowId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; message: string } | null>(null);
  /** Until the list shows everything that was sent. */
  const [saving, startSaving] = useTransition();
  /** The rows whose last change isn't in the list yet. */
  const [old, setOld] = useState<string[]>([]);
  const [removing, startRemoving] = useTransition();

  if (closing && !saving) {
    setClosing(null);
    // Someone who has opened another row in the meantime stays there.
    if (closing === editing) {
      setEditing(null);
      setNewRowId(null);
    }
  }

  function open(row: string) {
    setFlash(null);
    setClosing(null);
    setNewRowId(null);
    setEditing(row);
    focusAfter(headingId(kind, row));
  }

  /** Everything in the open form is saved. */
  function close() {
    if (!editing) return;
    focusAfter(editing === "new" ? addButtonId(kind) : editButtonId(kind, editing));
    setClosing(editing);
  }

  /** Every save goes through here, also the one that happens when a form is left. */
  const send: SendRow = async (row, action) => {
    if (row) setOld((rows) => [...rows, row]);
    const result = await new Promise<ScheduleActionResult>((resolve) =>
      startSaving(() => {
        resolve(action());
        // As a part of the transition, this happens together with the new list.
        if (row) setOld((rows) => rows.filter((_, i) => i !== rows.indexOf(row)));
      }),
    );
    if (!row && result.ok) setNewRowId(result.id ?? null);
    return result;
  };

  /** Takes a row out of the list, after asking. */
  function remove(question: string, action: Action) {
    if (!window.confirm(question)) return;
    startRemoving(async () => {
      const result = await action().catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setFlash(result);
      if (!result.ok) return;
      focusAfter(addButtonId(kind));
      router.refresh();
    });
  }

  return {
    editing,
    /** Not listed: its form is still open. */
    hidden: editing === "new" ? newRowId : null,
    flash,
    removing,
    open,
    close,
    send,
    remove,
    /** The list doesn't show yet what was saved in this row. */
    isOld: (row: string) => old.includes(row),
    /** The last change of a form that is gone by now couldn't be saved. */
    showLost: (message: string) => setFlash({ ok: false, message }),
  };
}
