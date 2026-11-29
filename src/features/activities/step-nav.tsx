import Link from "next/link";
import clsx from "clsx";
import { STEPS } from "@/lib/activities/questionnaire";
import type { Completeness } from "@/lib/activities/completeness";

/** Progress indicator for the questionnaire. Status is shown with text and icons, not color alone. */
export function StepNav({
  baseHref,
  current,
  completeness,
}: {
  baseHref: string;
  current: number;
  completeness: Completeness;
}) {
  return (
    <nav aria-label="Questionnaire steps" className="space-y-3">
      <div>
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">Profile {completeness.percent}% complete</span>
          <span className="text-ink-muted">
            {completeness.requiredDone} of {completeness.requiredTotal} required
          </span>
        </div>
        <div
          className="mt-1 h-2 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label="Required answers completed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completeness.percent}
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${completeness.percent}%` }} />
        </div>
      </div>
      <ol className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {STEPS.map((step) => {
          const state = completeness.steps[step.number];
          const active = step.number === current;
          const icon = state === "complete" ? "✓" : state === "incomplete" ? "!" : "·";
          const stateText = state === "complete" ? "complete" : state === "incomplete" ? "needs answers" : "optional";
          return (
            <li key={step.number} className="shrink-0">
              <Link
                href={`${baseHref}?step=${step.number}`}
                aria-current={active ? "step" : undefined}
                className={clsx(
                  "flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm",
                  active ? "bg-brand text-white" : "hover:bg-brand-soft",
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    active
                      ? "bg-white text-brand"
                      : state === "complete"
                        ? "bg-success-soft text-success"
                        : state === "incomplete"
                          ? "bg-warning-soft text-warning"
                          : "bg-line text-ink-muted",
                  )}
                >
                  {step.kind === "review" ? step.number : icon}
                </span>
                <span className="whitespace-nowrap">
                  {step.number}. {step.title}
                  {step.kind !== "review" ? <span className="sr-only"> ({stateText})</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
