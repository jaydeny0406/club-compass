"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { changeStatusAction, markVerifiedAction } from "./actions";
import { availableActions, NEEDS_COMPLETE_PROFILE, type StatusAction } from "@/lib/activities/lifecycle";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { Notice } from "@/components/ui/notice";
import type { ProfileStatus } from "@/lib/activities/catalog";

type Props = {
  schoolSlug: string;
  activityId: string;
  status: ProfileStatus;
  isAdmin: boolean;
  requireReview: boolean;
  canSubmit: boolean;
};

const LABEL: Record<StatusAction, string> = {
  submit: "Submit for review",
  publish: "Publish",
  approve: "Approve",
  return: "Return for revision",
  unpublish: "Unpublish",
  deactivate: "Mark inactive",
  reactivate: "Reactivate",
};

/** Actions that hide the activity from students get a confirmation first. */
const CONFIRM: Partial<Record<StatusAction, string>> = {
  unpublish: "Unpublish this activity? Students will no longer see it until it is published again.",
  deactivate: "Mark this activity inactive? Students will no longer see it.",
};

export function StatusActions(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [note, setNote] = useState("");
  const actions = availableActions(props);

  function run(action: StatusAction) {
    if (CONFIRM[action] && !window.confirm(CONFIRM[action])) return;
    setResult(null);
    startTransition(async () => {
      const res = await changeStatusAction(props.schoolSlug, props.activityId, action, action === "return" ? note : undefined).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setResult({ ok: res.ok, message: res.ok ? (res.message ?? "Done.") : res.message });
      if (res.ok) {
        setNote("");
        router.refresh();
      }
    });
  }

  function verify() {
    setResult(null);
    startTransition(async () => {
      const res = await markVerifiedAction(props.schoolSlug, props.activityId).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setResult({ ok: res.ok, message: res.ok ? (res.message ?? "Done.") : res.message });
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {result ? <Notice tone={result.ok ? "success" : "danger"}>{result.message}</Notice> : null}

      {actions.includes("return") ? (
        <div className="space-y-1">
          <label htmlFor="review-note" className="block font-medium">
            Notes for staff (required to return for revision)
          </label>
          <textarea id="review-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} maxLength={2000} />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {actions.map((action) => {
          const blocked = NEEDS_COMPLETE_PROFILE.includes(action) && !props.canSubmit;
          const variant = action === "publish" || action === "submit" ? "primary" : action === "deactivate" || action === "unpublish" ? "danger" : "secondary";
          return (
            <button
              key={action}
              type="button"
              disabled={pending || blocked}
              onClick={() => run(action)}
              className={buttonClass(variant)}
              aria-describedby={blocked ? "missing-help" : undefined}
            >
              {LABEL[action]}
            </button>
          );
        })}
        {props.status === "PUBLISHED" ? (
          <button type="button" disabled={pending} onClick={verify} className={buttonClass("secondary")}>
            Mark as up to date
          </button>
        ) : null}
      </div>
      {actions.some((a) => NEEDS_COMPLETE_PROFILE.includes(a)) && !props.canSubmit ? (
        <p id="missing-help" className="text-sm text-ink-muted">
          Finish the required answers above to submit or publish.
        </p>
      ) : null}
    </div>
  );
}
