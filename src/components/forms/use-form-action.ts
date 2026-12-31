import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { CONNECTION_ERROR } from "@/lib/activities/errors";

type Refused = { ok: false; message?: string; errors?: Record<string, string> };

/** Puts the focus on the first answer that needs fixing. */
export const focusFirstProblem = (form: HTMLFormElement | null) =>
  form?.querySelector<HTMLElement>("input[aria-invalid], [aria-invalid] :is(input:not([type=hidden]), select)")?.focus();

/**
 * Sends a form to a server action. When something is wrong, everything that was typed stays, and the
 * focus goes to the first answer that needs fixing.
 */
export function useFormAction<Done extends { ok: true }>(send: (answers: FormData) => Promise<Done | Refused>, onDone: (result: Done) => void) {
  const form = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState<Refused | null>(null);
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    if (problem?.errors) focusFirstProblem(form.current);
  }, [problem]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answers = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await send(answers).catch((): Refused => ({ ok: false, message: CONNECTION_ERROR }));
      setProblem(result.ok ? null : result);
      if (result.ok) onDone(result);
    });
  }

  return { form, submit, pending, message: problem?.message, errors: problem?.errors ?? {} };
}
