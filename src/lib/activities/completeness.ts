import { STEPS, type FieldDef } from "./questionnaire";
import type { FormValue, FormValues } from "@/lib/validation/activity";

export type MissingItem = { key: string; label: string; step: number };
export type ExtraCheck = MissingItem & { done: boolean };

export type Completeness = {
  percent: number;
  requiredTotal: number;
  requiredDone: number;
  missing: MissingItem[];
  /** Per step: "complete" (all required present), "incomplete", or "optional" (nothing required). */
  steps: Record<number, "complete" | "incomplete" | "optional">;
};

export function isFilled(value: FormValue | undefined): boolean {
  if (value === undefined) return false;
  if (Array.isArray(value)) return value.length > 0;
  return value.trim() !== "";
}

function isVisible(field: FieldDef, values: FormValues): boolean {
  if (!field.showWhen) return true;
  const controller = values[field.showWhen.field];
  return typeof controller === "string" && field.showWhen.in.includes(controller);
}

/**
 * Required-field progress for the questionnaire. `extras` covers requirements that are not a
 * single field, such as "has a meeting schedule".
 */
export function computeCompleteness(values: FormValues, extras: ExtraCheck[] = []): Completeness {
  const missing: MissingItem[] = [];
  let total = 0;
  let done = 0;
  const stepState: Completeness["steps"] = {};

  for (const step of STEPS) {
    let stepRequired = 0;
    let stepDone = 0;
    for (const field of step.fields) {
      if (!field.required || !isVisible(field, values)) continue;
      stepRequired++;
      if (isFilled(values[field.name])) stepDone++;
      else missing.push({ key: field.missingKey ?? field.name, label: field.label, step: step.number });
    }
    for (const extra of extras.filter((e) => e.step === step.number)) {
      stepRequired++;
      if (extra.done) stepDone++;
      else missing.push({ key: extra.key, label: extra.label, step: extra.step });
    }
    total += stepRequired;
    done += stepDone;
    if (step.kind !== "review") {
      stepState[step.number] = stepRequired === 0 ? "optional" : stepDone === stepRequired ? "complete" : "incomplete";
    }
  }

  return {
    percent: total === 0 ? 100 : Math.round((done / total) * 100),
    requiredTotal: total,
    requiredDone: done,
    missing,
    steps: stepState,
  };
}
