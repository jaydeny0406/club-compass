"use client";
import { useState, useTransition } from "react";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { markVerifiedAction, type ActionResult } from "@/features/activities/actions";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import type { Unchecked } from "@/lib/activities/page-check";

/** Asks a teacher to read through a page that was filled in from last school year, or from the school's document. */
export function PageCheck({ schoolSlug, activityId, source, yearLabel }: { schoolSlug: string; activityId: string; source: Unchecked | null; yearLabel: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  if (!source) return result?.ok ? <Notice tone="success">{result.message}</Notice> : null;
  return (
    <Notice tone="warning" title={source === "LAST_YEAR" ? `Please check this page for ${yearLabel}` : "Please check this page"}>
      <div className="space-y-2">
        <p>
          {source === "LAST_YEAR"
            ? "Its answers are still the ones from last school year. "
            : "Its answers were copied from a document your school already had, so you don’t have to type them. "}
          Look through the steps and change anything that is different now. When it all looks right, press the button.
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
        {result && !result.ok ? <p className="font-semibold text-danger-ink">{result.message}</p> : null}
      </div>
    </Notice>
  );
}
