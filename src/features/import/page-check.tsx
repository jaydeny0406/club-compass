"use client";
import { useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { markVerifiedAction, type ActionResult } from "@/features/activities/actions";
import { CONNECTION_ERROR } from "@/lib/activities/errors";

/** Asks a teacher to read through a page that was filled in from the school's document. */
export function PageCheck({ schoolSlug, activityId, needsCheck }: { schoolSlug: string; activityId: string; needsCheck: boolean }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  if (!needsCheck) return result?.ok ? <Notice tone="success">{result.message}</Notice> : null;
  return (
    <Notice tone="warning" title="Please check this page">
      <div className="space-y-2">
        <p>
          Its answers were copied from a document your school already had, so you don’t have to type them. Look through the steps and change anything that is different now. When it
          all looks right, press the button.
        </p>
        <button
          type="button"
          disabled={pending}
          className={buttonClass("secondary", "sm")}
          onClick={() =>
            startTransition(async () => {
              setResult(await markVerifiedAction(schoolSlug, activityId).catch(() => ({ ok: false as const, message: CONNECTION_ERROR })));
            })
          }
        >
          {pending ? "Saving…" : "Everything is up to date"}
        </button>
        {result && !result.ok ? <p className="font-semibold text-danger">{result.message}</p> : null}
      </div>
    </Notice>
  );
}
