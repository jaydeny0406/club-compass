"use client";
/* eslint-disable react-hooks/incompatible-library -- React Hook Form's watch() is used for autosave; this app does not use the React Compiler. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { useFieldArray, useForm, type Control, type UseFormRegister, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import clsx from "clsx";
import type { FieldDef, StepDef } from "@/lib/activities/questionnaire";
import { PERSON_EMAIL_MAX, PERSON_NAME_MAX, PERSON_TITLE_MAX, type PersonInput } from "@/lib/activities/people";
import { countWords, stepSchema, type DynamicOptions, type FormValue, type FormValues } from "@/lib/validation/activity";
import { isFilled } from "@/lib/activities/completeness";
import { RequiredTag } from "@/components/forms/required-tag";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { saveActivityStepAction } from "./actions";

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: string }
  | { kind: "blocked"; message: string }
  | { kind: "error"; message: string };

const AUTOSAVE_DELAY_MS = 1200;

const blankPerson = (): PersonInput => ({ name: "", title: "", email: "" });

/** People lists start with one empty box so staff can type straight away. */
function withBlankPeopleRows(step: StepDef, values: FormValues): FormValues {
  const out = { ...values };
  for (const field of step.fields) {
    if (field.kind !== "people") continue;
    const rows = out[field.name];
    if (!Array.isArray(rows) || rows.length === 0) out[field.name] = [blankPerson()];
  }
  return out;
}

type Answers = Record<string, string>;

/** Every answer of a step as text, to see which ones are different. */
function answersOf(step: StepDef, values: FormValues): Answers {
  return Object.fromEntries(
    step.fields.map(({ name, kind }) => {
      const answer = values[name] ?? "";
      // The form has ticked boxes in another order than the database.
      return [name, JSON.stringify(kind === "checkboxes" && Array.isArray(answer) ? [...answer].sort() : answer)];
    }),
  );
}
const newAnswers = (now: Answers, before: Answers) => Object.keys(now).filter((name) => now[name] !== before[name]);

export function StepForm({
  schoolSlug,
  activityId,
  step,
  dynamic,
  defaultValues,
  isPublished,
  prevHref,
  nextHref,
  children,
}: {
  schoolSlug: string;
  activityId: string;
  step: StepDef;
  dynamic: DynamicOptions;
  defaultValues: FormValues;
  isPublished: boolean;
  prevHref: string | null;
  nextHref: string | null;
  /** Shown after the questions. It saves on its own. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const schema = useMemo(() => stepSchema(step, dynamic), [step, dynamic]);
  const startingValues = useMemo(() => withBlankPeopleRows(step, defaultValues), [step, defaultValues]);
  const form = useForm<FormValues>({
    defaultValues: startingValues,
    resolver: zodResolver(schema as never) as never,
    mode: "onChange",
  });
  const { register, watch, getValues, getFieldState, trigger, setError, formState, control, reset } = form;
  /** What is stored, as far as this page knows. */
  const stored = useRef(answersOf(step, startingValues));
  // Someone who comes back to a step right away can get a page from before their last answers were saved.
  // Those answers come with the next page, and they show as long as nothing new was typed.
  const touched = useRef(false);
  useEffect(() => {
    const answers = answersOf(step, startingValues);
    if (touched.current || newAnswers(answers, stored.current).length === 0) return;
    stored.current = answers;
    reset(startingValues, { keepErrors: true, keepFieldsRef: true });
  }, [reset, startingValues, step]);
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
      // Only these are saved. The others can be newer in the database by now: another teacher, or another tab.
      const answers = answersOf(step, current);
      const changed = newAnswers(answers, stored.current);
      if (!dirtySinceSave.current && changed.length === 0) return true;
      setSave({ kind: "saving" });
      dirtySinceSave.current = false;
      let result: Awaited<ReturnType<typeof saveActivityStepAction>>;
      try {
        result = await saveActivityStepAction(schoolSlug, activityId, step.number, current, changed);
      } catch {
        dirtySinceSave.current = true;
        setSave({ kind: "error", message: `${CONNECTION_ERROR} Your answers are still here.` });
        return false;
      }
      if (result.ok) {
        stored.current = answers;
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

  const scheduleSave = useCallback(() => {
    touched.current = true;
    dirtySinceSave.current = true;
    setSave((s) => (s.kind === "saving" ? s : { kind: "idle" }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
  }, [saveNow]);

  // Autosave after the user pauses typing. (Removing a person's box doesn't fire watch(), so
  // PeopleField calls scheduleSave itself.)
  useEffect(() => {
    const subscription = watch((_value, info) => {
      if (info.name) scheduleSave();
    });
    return () => subscription.unsubscribe();
  }, [watch, scheduleSave]);

  const latestSave = useRef(saveNow);
  useEffect(() => {
    latestSave.current = saveNow;
  }, [saveNow]);

  // Warn before closing the tab with unsaved changes. Going to another page saves them right away.
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirtySinceSave.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => {
      window.removeEventListener("beforeunload", handler);
      if (dirtySinceSave.current) void latestSave.current();
    };
  }, []);

  /** The buttons are at the end of the form, and the answer that needs a change may be far above them. */
  function goToProblem() {
    const wrong = step.fields.find((f) => getFieldState(f.name).invalid);
    if (wrong) document.querySelector<HTMLElement>(`[name="${wrong.name}"], [name^="${wrong.name}."]`)?.focus();
  }

  async function go(href: string | null) {
    if (!href) return;
    if (!dirtySinceSave.current || (await saveNow())) router.push(href);
    else goToProblem();
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void (async () => {
          if (!(await saveNow())) goToProblem();
          else if (nextHref) router.push(nextHref);
        })();
      }}
      className="space-y-6"
      data-ready={hydrated ? "true" : undefined}
    >
      <SaveIndicator state={save} />

      {step.fields.map((field) =>
        !isVisible(field, values) ? null : field.kind === "people" ? (
          <PeopleField
            key={field.name}
            field={field}
            control={control}
            register={register}
            errors={formState.errors}
            onRemove={scheduleSave}
          />
        ) : (
          <Field
            key={field.name}
            field={field}
            register={register}
            errors={formState.errors}
            initial={startingValues[field.name]}
            current={values[field.name]}
          />
        ),
      )}

      {children}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        {prevHref ? (
          <button type="button" className={buttonClass("secondary")} onClick={() => void go(prevHref)}>
            Back
          </button>
        ) : null}
        <button type="submit" className={buttonClass("primary")}>
          {nextHref ? "Continue" : "Done"}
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

/** Something that wasn't saved stays in view while scrolling (globals.css keeps the answers clear of it). */
const NOT_SAVED = "not-saved sticky top-2 z-10 rounded-lg border px-3 py-2 shadow-sm";

function SaveIndicator({ state }: { state: SaveState }) {
  let text = "Changes save automatically.";
  let look = "text-ink-muted";
  if (state.kind === "saving") text = "Saving…";
  if (state.kind === "saved") {
    text = `Saved ${new Date(state.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
    look = "text-success";
  }
  if (state.kind === "blocked") {
    text = `Not saved yet. ${state.message}`;
    look = `${NOT_SAVED} border-warning/30 bg-warning-soft text-warning-ink`;
  }
  if (state.kind === "error") {
    text = `Couldn't save. ${state.message}`;
    look = `${NOT_SAVED} border-danger/30 bg-danger-soft text-danger-ink`;
  }
  return (
    <p role="status" aria-live="polite" className={clsx("text-sm font-medium", look)} data-testid="save-status">
      {text}
    </p>
  );
}

function errorMessage(errors: FieldErrors<FormValues>, name: string): string | undefined {
  const error = errors[name] as { message?: unknown; root?: { message?: unknown } } | undefined;
  const message = error?.message ?? error?.root?.message;
  return typeof message === "string" ? message : undefined;
}

function Field({
  field,
  register,
  errors,
  initial,
  current,
}: {
  field: FieldDef;
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
  /** Server-rendered starting value so the form shows saved answers before JavaScript loads. */
  initial: FormValue | undefined;
  /** Live value, for the word counter. */
  current: FormValue | undefined;
}) {
  const initialList = Array.isArray(initial) ? initial.filter((v): v is string => typeof v === "string") : initial ? [initial] : [];
  const initialText = typeof initial === "string" ? initial : "";
  const id = `f-${field.name}`;
  const error = errorMessage(errors, field.name);
  const words = field.maxWords ? countWords(typeof current === "string" ? current : initialText) : null;
  const describedBy =
    [field.help ? `${id}-help` : null, words !== null ? `${id}-count` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") ||
    undefined;
  const label = (
    <>
      {field.label}
      {field.required ? <RequiredTag /> : null}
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
        <textarea rows={field.maxWords ? 6 : field.kind === "lines" ? 3 : 4} maxLength={field.maxLength} className={inputClass} {...common} />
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
          type={field.kind === "number" ? "number" : field.kind === "url" ? "url" : field.kind === "date" ? "date" : "text"}
          inputMode={field.kind === "number" ? "numeric" : undefined}
          step={field.kind === "number" ? "1" : undefined}
          min={field.min}
          max={field.max}
          maxLength={field.kind === "text" || field.kind === "tags" ? (field.kind === "tags" ? 600 : field.maxLength) : undefined}
          placeholder={field.placeholder}
          className={inputClass}
          {...common}
        />
      )}
      {words !== null && field.maxWords ? (
        <p id={`${id}-count`} className={clsx("text-sm", words > field.maxWords ? "font-semibold text-danger" : "text-ink-muted")}>
          {words} / {field.maxWords} words
        </p>
      ) : null}
      {errorText}
    </div>
  );
}

/** One box per person (name, optional title and email), with buttons to add and remove boxes. */
function PeopleField({
  field,
  control,
  register,
  errors,
  onRemove,
}: {
  field: FieldDef;
  control: Control<FormValues>;
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
  /** Removing a box changes what is saved, so it triggers an autosave. */
  onRemove: () => void;
}) {
  const { fields: rows, append, remove } = useFieldArray({ control, name: field.name as never });
  const id = `f-${field.name}`;
  const error = errorMessage(errors, field.name);
  const noun = field.person?.noun ?? "person";
  const max = field.maxItems ?? 10;
  const describedBy = [field.help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset className="space-y-3" aria-describedby={describedBy} aria-invalid={error ? true : undefined} data-testid={`people-${field.name}`}>
      <legend className="mb-1 font-medium">
        {field.label}
        {field.required ? <RequiredTag /> : null}
      </legend>
      {field.help ? (
        <p id={`${id}-help`} className="text-sm text-ink-muted">
          {field.help}
        </p>
      ) : null}
      <ol className="space-y-3">
        {rows.map((row, index) => {
          const n = index + 1;
          return (
            <li key={row.id} className="rounded-lg border border-line bg-canvas p-3">
              <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                <div className="space-y-1">
                  <label htmlFor={`${id}-${index}-name`} className="block text-sm font-medium">
                    Name<span className="sr-only">, {noun} {n}</span>
                  </label>
                  <input
                    id={`${id}-${index}-name`}
                    type="text"
                    maxLength={PERSON_NAME_MAX}
                    autoComplete="off"
                    className={inputClass}
                    {...register(`${field.name}.${index}.name` as never)}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor={`${id}-${index}-title`} className="block text-sm font-medium">
                    Title (optional)<span className="sr-only">, {noun} {n}</span>
                  </label>
                  <input
                    id={`${id}-${index}-title`}
                    type="text"
                    maxLength={PERSON_TITLE_MAX}
                    autoComplete="off"
                    placeholder={field.person ? `e.g. ${field.person.titleExample}` : undefined}
                    className={inputClass}
                    {...register(`${field.name}.${index}.title` as never)}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor={`${id}-${index}-email`} className="block text-sm font-medium">
                    School email (optional)<span className="sr-only">, {noun} {n}</span>
                  </label>
                  <input
                    id={`${id}-${index}-email`}
                    type="email"
                    maxLength={PERSON_EMAIL_MAX}
                    autoComplete="off"
                    className={inputClass}
                    {...register(`${field.name}.${index}.email` as never)}
                  />
                </div>
                <button
                  type="button"
                  className={buttonClass("ghost", "md", "justify-self-end text-danger hover:bg-danger-soft")}
                  onClick={() => {
                    remove(index);
                    onRemove();
                  }}
                  aria-label={`Remove ${noun} ${n}`}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {rows.length < max ? (
        <button type="button" className={buttonClass("secondary", "sm")} onClick={() => append(blankPerson() as never)}>
          + Add {rows.length === 0 ? "a" : "another"} {noun}
        </button>
      ) : (
        <p className="text-sm text-ink-muted">You can list up to {max}.</p>
      )}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
