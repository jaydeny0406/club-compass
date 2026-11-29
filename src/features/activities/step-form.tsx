"use client";
/* eslint-disable react-hooks/incompatible-library -- React Hook Form's watch() is used for autosave; this app does not use the React Compiler. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { useForm, type UseFormRegister, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import clsx from "clsx";
import type { FieldDef, StepDef } from "@/lib/activities/questionnaire";
import { stepSchema, type DynamicOptions, type FormValue, type FormValues } from "@/lib/validation/activity";
import { isFilled } from "@/lib/activities/completeness";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { saveActivityStepAction } from "./actions";

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: string }
  | { kind: "blocked"; message: string }
  | { kind: "error"; message: string };

const AUTOSAVE_DELAY_MS = 1200;

export function StepForm({
  schoolSlug,
  activityId,
  step,
  dynamic,
  defaultValues,
  isPublished,
  prevHref,
  nextHref,
}: {
  schoolSlug: string;
  activityId: string;
  step: StepDef;
  dynamic: DynamicOptions;
  defaultValues: FormValues;
  isPublished: boolean;
  prevHref: string | null;
  nextHref: string | null;
}) {
  const router = useRouter();
  const schema = useMemo(() => stepSchema(step, dynamic), [step, dynamic]);
  const form = useForm<FormValues>({
    defaultValues,
    resolver: zodResolver(schema as never) as never,
    mode: "onChange",
  });
  const { register, watch, getValues, trigger, setError, formState } = form;
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const dirtySinceSave = useRef(false);

  const values = watch();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (inFlight.current) await inFlight.current;

    const run = (async () => {
      const current = getValues();
      if (isPublished) {
        const emptyRequired = step.fields.find((f) => f.required && isVisible(f, current) && !isFilled(current[f.name]));
        if (emptyRequired) {
          setSave({ kind: "blocked", message: `“${emptyRequired.label}” is required while this activity is published.` });
          setError(emptyRequired.name, { message: "Required while this activity is published." });
          return false;
        }
      }
      const valid = await trigger();
      if (!valid) {
        setSave({ kind: "blocked", message: "Fix the highlighted answers to save." });
        return false;
      }
      setSave({ kind: "saving" });
      dirtySinceSave.current = false;
      let result: Awaited<ReturnType<typeof saveActivityStepAction>>;
      try {
        result = await saveActivityStepAction(schoolSlug, activityId, step.number, current);
      } catch {
        dirtySinceSave.current = true;
        setSave({ kind: "error", message: `${CONNECTION_ERROR} Your answers are still here.` });
        return false;
      }
      if (result.ok) {
        setSave({ kind: "saved", at: result.savedAt });
        router.refresh();
        return true;
      }
      // Not saved: keep the "unsaved changes" warning on.
      dirtySinceSave.current = true;
      for (const [name, message] of Object.entries(result.errors ?? {})) setError(name, { message });
      setSave({ kind: "error", message: result.message });
      return false;
    })();
    inFlight.current = run;
    try {
      return await run;
    } finally {
      inFlight.current = null;
    }
  }, [activityId, getValues, isPublished, router, schoolSlug, setError, step, trigger]);

  // Autosave after the user pauses typing.
  useEffect(() => {
    const subscription = watch((_value, info) => {
      if (!info.name) return;
      dirtySinceSave.current = true;
      setSave((s) => (s.kind === "saving" ? s : { kind: "idle" }));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
    });
    return () => subscription.unsubscribe();
  }, [watch, saveNow]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirtySinceSave.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  async function go(href: string | null) {
    if (!href) return;
    const ok = dirtySinceSave.current ? await saveNow() : true;
    if (ok) router.push(href);
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          const ok = await saveNow();
          if (ok && nextHref) router.push(nextHref);
        })();
      }}
      className="space-y-6"
      data-ready={hydrated ? "true" : undefined}
    >
      <SaveIndicator state={save} />

      {step.fields.map((field) =>
        isVisible(field, values) ? (
          <Field key={field.name} field={field} register={register} errors={formState.errors} initial={defaultValues[field.name]} />
        ) : null,
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        {prevHref ? (
          <button type="button" className={buttonClass("secondary")} onClick={() => void go(prevHref)}>
            Back
          </button>
        ) : null}
        <button type="button" className={buttonClass("secondary")} onClick={() => void saveNow()}>
          Save draft
        </button>
        <button type="submit" className={buttonClass("primary")}>
          {nextHref ? "Save and continue" : "Save"}
        </button>
      </div>
    </form>
  );
}

function isVisible(field: FieldDef, values: FormValues): boolean {
  if (!field.showWhen) return true;
  const controller = values[field.showWhen.field];
  return typeof controller === "string" && field.showWhen.in.includes(controller);
}

function SaveIndicator({ state }: { state: SaveState }) {
  let text = "Changes save automatically.";
  let tone = "text-ink-muted";
  if (state.kind === "saving") text = "Saving…";
  if (state.kind === "saved") {
    text = `Saved ${new Date(state.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
    tone = "text-success";
  }
  if (state.kind === "blocked") {
    text = `Not saved yet. ${state.message}`;
    tone = "text-warning";
  }
  if (state.kind === "error") {
    text = `Couldn't save. ${state.message}`;
    tone = "text-danger";
  }
  return (
    <p role="status" aria-live="polite" className={clsx("text-sm font-medium", tone)} data-testid="save-status">
      {text}
    </p>
  );
}

function Field({
  field,
  register,
  errors,
  initial,
}: {
  field: FieldDef;
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
  /** Server-rendered starting value so the form shows saved answers before JavaScript loads. */
  initial: FormValue | undefined;
}) {
  const initialList = Array.isArray(initial) ? initial : initial ? [initial] : [];
  const initialText = typeof initial === "string" ? initial : "";
  const id = `f-${field.name}`;
  const error = errors[field.name]?.message as string | undefined;
  const describedBy = [field.help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  const label = (
    <>
      {field.label}
      {field.required ? <span className="ml-1 text-xs font-semibold text-accent">Required to publish</span> : null}
    </>
  );
  const help = field.help ? (
    <p id={`${id}-help`} className="text-sm text-ink-muted">
      {field.help}
    </p>
  ) : null;
  const errorText = error ? (
    <p id={`${id}-error`} className="text-sm font-medium text-danger">
      {error}
    </p>
  ) : null;

  if (field.kind === "radio" || field.kind === "checkboxes") {
    const type = field.kind === "radio" ? "radio" : "checkbox";
    return (
      <fieldset className="space-y-2" aria-describedby={describedBy} aria-invalid={error ? true : undefined}>
        <legend className="mb-1 font-medium">{label}</legend>
        {help}
        <div className={clsx("grid gap-2", (field.options?.length ?? 0) > 4 && "sm:grid-cols-2")}>
          {(field.options ?? []).map((option) => (
            <label
              key={option.value}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-brand-soft"
            >
              <input
                type={type}
                value={option.value}
                defaultChecked={initialList.includes(option.value)}
                {...register(field.name)}
                className="mt-1 size-4 accent-[var(--color-brand)]"
              />
              <span>
                <span className="font-medium">{option.label}</span>
                {option.description ? <span className="block text-sm text-ink-muted">{option.description}</span> : null}
              </span>
            </label>
          ))}
        </div>
        {errorText}
      </fieldset>
    );
  }

  const common = {
    id,
    defaultValue: initialText,
    "aria-describedby": describedBy,
    "aria-invalid": error ? true : undefined,
    ...register(field.name),
  };

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-medium">
        {label}
      </label>
      {help}
      {field.kind === "textarea" || field.kind === "lines" ? (
        <textarea rows={field.kind === "lines" ? 3 : 4} maxLength={field.maxLength} className={inputClass} {...common} />
      ) : field.kind === "select" ? (
        <select className={inputClass} {...common}>
          <option value="">Choose…</option>
          {(field.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.kind === "number" ? "number" : field.kind === "email" ? "email" : field.kind === "url" ? "url" : field.kind === "date" ? "date" : "text"}
          inputMode={field.kind === "number" ? "decimal" : undefined}
          step={field.kind === "number" ? (field.decimals === 2 ? "0.01" : field.decimals === 1 ? "0.1" : "1") : undefined}
          min={field.min}
          max={field.max}
          maxLength={field.kind === "text" || field.kind === "tags" ? (field.kind === "tags" ? 600 : field.maxLength) : undefined}
          placeholder={field.placeholder}
          className={inputClass}
          {...common}
        />
      )}
      {errorText}
    </div>
  );
}
