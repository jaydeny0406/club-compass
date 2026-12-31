"use client";
import { useState } from "react";
import clsx from "clsx";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { HOUR_CHOICES, MINUTE_CHOICES, joinTime, splitTime, type Period, type TimeParts } from "@/lib/dates/time-step";
import { RequiredTag } from "./required-tag";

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
  clearable = !required,
  // Most activities meet after school.
  emptyPeriod = "PM",
  onChange,
  onClear,
}: {
  idPrefix: string;
  name: string;
  label: string;
  /** "HH:MM" (24-hour). */
  defaultValue?: string | null;
  error?: string;
  required?: boolean;
  clearable?: boolean;
  /** What an empty time starts on. */
  emptyPeriod?: Period;
  /** Called with the new "HH:MM", or "" as long as the minute is missing. */
  onChange?: (value: string) => void;
  /** Clearing is a button press, not a form change event, so autosaving forms listen here. */
  onClear?: () => void;
}) {
  const empty: TimeParts = { hour: "", minute: "", period: emptyPeriod };
  const [parts, setParts] = useState(defaultValue ? splitTime(defaultValue) : empty);
  const value = joinTime(parts);
  const id = `${idPrefix}-${name}`;

  function change(next: TimeParts) {
    setParts(next);
    onChange?.(joinTime(next));
  }

  const list = (part: "hour" | "minute", caption: string, choices: string[]) => (
    <label className="w-16 space-y-1 text-center text-xs text-ink-muted">
      <span className="block">{caption}</span>
      <select
        size={4}
        value={parts[part]}
        onChange={(e) => {
          const chosen = e.currentTarget.value;
          // Choosing an hour first means "on the hour" until a minute is picked.
          change({ ...parts, [part]: chosen, ...(part === "hour" && !parts.minute ? { minute: "00" } : {}) });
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
              onChange={(e) => change({ ...parts, period: e.currentTarget.value as Period })}
              className={inputClass}
            >
              <option value="AM">AM</option>
              <option value="PM">PM</option>
            </select>
          </label>
          {clearable && (parts.hour || parts.minute) ? (
            <button
              type="button"
              className={buttonClass("ghost", "sm", "w-full")}
              onClick={() => {
                change(empty);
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
