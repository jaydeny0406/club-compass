import { Link } from "@/components/ui/link";
import clsx from "clsx";
import { STEPS } from "@/lib/activities/questionnaire";
import type { Completeness } from "@/lib/activities/completeness";

/** Goes straight to the step's questions, below what else is on the page. On a computer everything fits, so it stays at the top. */
export const stepHref = (editHref: string, step: number) => `${editHref}?step=${step}#step`;

/**
 * Progress indicator for the questionnaire. Status is shown with text and icons, not color alone.
 * Phones and tablets show a row of numbers: the names don't fit next to each other, and the name of
 * the open step is right below it.
 */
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
          <span className="font-semibold">{completeness.percent}% of questions answered</span>
          <span className="text-ink-muted">
            {completeness.missing.length === 0 ? "Ready to publish" : `${completeness.missing.length} required left`}
          </span>
        </div>
        <div
          className="mt-1 h-2 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label="Questions answered"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completeness.percent}
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${completeness.percent}%` }} />
        </div>
      </div>
      <ol className="flex gap-1 lg:flex-col">
        {STEPS.map((step) => {
          const state = completeness.steps[step.number];
          const active = step.number === current;
          const icon = state === "answered" ? "✓" : state === "missing-required" ? "!" : "·";
          const stateText = state === "answered" ? "started" : state === "missing-required" ? "required answer missing" : "not started";
          return (
            <li key={step.number} className="min-w-0 flex-1 lg:flex-none">
              <Link
                href={stepHref(baseHref, step.number)}
                aria-current={active ? "step" : undefined}
                className={clsx(
                  "flex min-h-11 flex-col items-center gap-0.5 rounded-lg py-1.5 text-sm lg:flex-row lg:gap-2 lg:px-3 lg:py-2",
                  active ? "bg-brand text-white" : "hover:bg-brand-soft",
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    active
                      ? "bg-white text-brand"
                      : state === "answered"
                        ? "bg-success-soft text-success-ink"
                        : state === "missing-required"
                          ? "bg-warning-soft text-warning-ink"
                          : "bg-line text-ink-muted",
                  )}
                >
                  {step.kind === "review" ? step.number : icon}
                </span>
                <span>
                  {step.number}
                  <span className="sr-only lg:not-sr-only">. {step.title}</span>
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
