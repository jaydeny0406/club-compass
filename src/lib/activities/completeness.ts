import { STEPS, type FieldDef } from "./questionnaire";
import type { FormValue, FormValues } from "@/lib/validation/activity";
import type { PersonInput } from "./people";

export type MissingItem = { key: string; label: string; step: number };

/**
 * Answers that are not single form fields, such as "has at least one meeting time". Required ones
 * carry a key and label for the missing list.
 */
export type ExtraAnswer = { step: number; answered: boolean; required?: { key: string; label: string } };

export type StepState = "missing-required" | "answered" | "not-started";

export type Completeness = {
  /** Share of all questions answered (encourages completeness without requiring it). */
  percent: number;
  answered: number;
  total: number;
  /** Required answers still missing; publishing is blocked until this is empty. */
  missing: MissingItem[];
  steps: Record<number, StepState>;
};

export function isFilled(value: FormValue | undefined): boolean {
  if (value === undefined) return false;
  // Checkbox groups count when anything is ticked; people lists when someone has a name.
  if (Array.isArray(value)) return (value as (string | PersonInput)[]).some((v) => typeof v === "string" || v.name.trim() !== "");
  return value.trim() !== "";
}

function isVisible(field: FieldDef, values: FormValues): boolean {
  if (!field.showWhen) return true;
  const controller = values[field.showWhen.field];
  return typeof controller === "string" && field.showWhen.in.includes(controller);
}

export function computeCompleteness(values: FormValues, extras: ExtraAnswer[] = []): Completeness {
  const missing: MissingItem[] = [];
  const steps: Completeness["steps"] = {};
  let answered = 0;
  let total = 0;

  for (const step of STEPS) {
    if (step.kind === "review") continue;
    let stepAnswered = 0;
    let stepMissingRequired = false;

    for (const field of step.fields) {
      if (!isVisible(field, values)) continue;
      total++;
      if (isFilled(values[field.name])) {
        answered++;
        stepAnswered++;
      } else if (field.required) {
        stepMissingRequired = true;
        missing.push({ key: field.missingKey ?? field.name, label: field.label, step: step.number });
      }
    }
    for (const extra of extras.filter((e) => e.step === step.number)) {
      total++;
      if (extra.answered) {
        answered++;
        stepAnswered++;
      } else if (extra.required) {
        stepMissingRequired = true;
        missing.push({ key: extra.required.key, label: extra.required.label, step: step.number });
      }
    }
    steps[step.number] = stepMissingRequired ? "missing-required" : stepAnswered > 0 ? "answered" : "not-started";
  }

  return { percent: total === 0 ? 100 : Math.round((answered / total) * 100), answered, total, missing, steps };
}
