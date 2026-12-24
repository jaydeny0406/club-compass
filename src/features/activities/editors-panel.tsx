"use client";
// The teachers who can edit this page. Only administrators see it.
import { useId, useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass, inputClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import type { ActionResult } from "./actions";
import { addEditorAction, removeEditorAction } from "./editor-actions";
import type { Editors } from "./queries";

export function EditorsPanel({ schoolSlug, activityId, editors }: { schoolSlug: string; activityId: string; editors: Editors }) {
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [email, setEmail] = useState("");
  const people = [
    ...editors.staff.map((s) => ({ key: s.userId, name: s.name, detail: s.email, who: { userId: s.userId } })),
    ...editors.waiting.map((w) => ({ key: w, name: w, detail: "Hasn’t signed in yet", who: { email: w } })),
  ];
  const [open, setOpen] = useState(people.length === 0);

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    setResult(null);
    startTransition(async () => {
      const outcome = await action().catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setResult(outcome);
      if (outcome.ok) onSuccess?.();
    });
  }

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className={`${cardClass} p-4 text-sm`}>
      <summary className="cursor-pointer font-semibold">Who can edit ({people.length})</summary>
      <div className="mt-3 space-y-4">
        {people.length === 0 ? <p className="text-warning">No teacher yet. Only administrators can edit this page.</p> : null}
        <ul className="space-y-3">
          {people.map((person) => (
            <li key={person.key} className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <span className="block font-medium break-words">{person.name}</span>
                <span className="block break-words text-ink-muted">{person.detail}</span>
              </span>
              <button
                type="button"
                disabled={pending}
                className={buttonClass("ghost", "sm")}
                onClick={() => {
                  if (window.confirm(`Remove ${person.name}? They won’t be able to edit this page anymore.`)) run(() => removeEditorAction(schoolSlug, activityId, person.who));
                }}
              >
                Remove <span className="sr-only">{person.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => addEditorAction(schoolSlug, activityId, email),
              () => setEmail(""),
            );
          }}
        >
          <label htmlFor={id} className="block font-medium">
            Add a teacher by school email
          </label>
          <input id={id} type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          <button type="submit" disabled={pending || !email.trim()} className={buttonClass("secondary", "sm")}>
            {pending ? "Saving…" : "Add teacher"}
          </button>
        </form>
        {result ? <Notice tone={result.ok ? "success" : "danger"}>{result.message}</Notice> : null}
      </div>
    </details>
  );
}
