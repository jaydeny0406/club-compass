"use client";
import { useState } from "react";
import clsx from "clsx";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { HOUR_CHOICES, MINUTE_CHOICES, joinTime, splitTime, type Period, type TimeParts } from "@/lib/dates/time-step";
import { RequiredTag } from "./required-tag";

// Most activities meet after school, so an empty time starts on PM.
const EMPTY: TimeParts = { hour: "", minute: "", period: "PM" };

/**
 * Time of day without typing: scroll and click an hour and a minute (5-minute steps), and pick AM or
 * PM from a dropdown. Submits 24-hour "HH:MM" under `name`, or "" when no time is chosen.
 *
 * The lists are native <select size>, so arrow keys and screen readers work, and phones show their
 * own scrolling picker.
 */
export function TimeField({
  idPrefix,
  name,
  label,
  defaultValue,
  error,
  required,
  onClear,
}: {
  idPrefix: string;
  name: string;
  label: string;
  /** "HH:MM" (24-hour). */
  defaultValue?: string | null;
  error?: string;
  required?: boolean;
  /** Clearing is a button press, not a form change event, so autosaving forms listen here. */
  onClear?: () => void;
}) {
  const [parts, setParts] = useState<TimeParts>(() => (defaultValue ? splitTime(defaultValue) : EMPTY));
  const value = joinTime(parts);
  const id = `${idPrefix}-${name}`;

  const list = (part: "hour" | "minute", caption: string, choices: string[]) => (
    <label className="w-16 space-y-1 text-center text-xs text-ink-muted">
      <span className="block">{caption}</span>
      <select
        size={4}
        value={parts[part]}
        onChange={(e) => {
          const chosen = e.currentTarget.value;
          // Choosing an hour first means "on the hour" until a minute is picked.
          setParts((p) => ({ ...p, [part]: chosen, ...(part === "hour" && !p.minute ? { minute: "00" } : {}) }));
        }}
        className="time-list"
      >
        <option value="" hidden>
          –
        </option>
        {choices.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <fieldset className="space-y-1" aria-describedby={error ? `${id}-error` : undefined} aria-invalid={error ? true : undefined}>
      <legend className="mb-1 font-medium">
        {label}
        {required ? <RequiredTag>Required</RequiredTag> : null}
      </legend>
      <input type="hidden" name={name} value={value} />
      <div className={clsx("inline-flex flex-wrap items-start gap-2 rounded-lg border bg-surface p-3 shadow-sm", error ? "border-danger" : "border-line")}>
        {list("hour", "Hour", HOUR_CHOICES)}
        {list("minute", "Minute", MINUTE_CHOICES)}
        <div className="w-24 space-y-2">
          <label className="block space-y-1 text-center text-xs text-ink-muted">
            <span className="block">AM or PM</span>
            <select
              value={parts.period}
              onChange={(e) => {
                const period = e.currentTarget.value as Period;
                setParts((p) => ({ ...p, period }));
              }}
              className={inputClass}
            >
              <option value="AM">AM</option>
              <option value="PM">PM</option>
            </select>
          </label>
          {!required && (parts.hour || parts.minute) ? (
            <button
              type="button"
              className={buttonClass("ghost", "sm", "w-full")}
              onClick={() => {
                setParts(EMPTY);
                onClear?.();
              }}
            >
              Clear <span className="sr-only">{label}</span>
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
