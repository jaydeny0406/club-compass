import { useState } from "react";
import { ChipField, WeekdayField } from "@/components/forms/chip-fields";
import { TextField } from "@/components/forms/fields";
import { TimeField } from "@/components/forms/time-field";
import { useFormAction } from "@/components/forms/use-form-action";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { firstDayFrom, type OwnEvent } from "@/lib/calendar/items";
import { EVENT_KINDS, kindColors } from "@/lib/calendar/kinds";
import { formatDay, isCalendarDay, weekdayOf } from "@/lib/calendar/week";
import { repeatText } from "@/lib/calendar/words";
import { minutesOf, timeOf } from "@/lib/dates/time-step";
import { formatPlainDate } from "@/lib/dates/zoned";
import { changeEventDayAction, saveEventAction, type SaveEventResult } from "./actions";

export type EventStart = {
  /** The event to change, or null for a new one. */
  event: OwnEvent | null;
  /** Only this day of an event that repeats changes. */
  onlyDay: string | null;
  date: string;
  /** "HH:MM", or empty. */
  start: string;
  end: string;
};
export type SavedDays = Extract<SaveEventResult, { ok: true }>["days"];

const KIND_OPTIONS = EVENT_KINDS.map(({ value, label }) => ({ value, label, colors: kindColors(value) }));
const REPEAT_OPTIONS = [
  { value: "no", label: "No, just once" },
  { value: "yes", label: "Yes, every week" },
];
const SUNDAY_FIRST = [7, 1, 2, 3, 4, 5, 6];
const DAY = 24 * 60;

export function EventForm({ schoolSlug, start, onSaved, onCancel }: { schoolSlug: string; start: EventStart; onSaved: (days: SavedDays) => void; onCancel: () => void }) {
  const { event, onlyDay } = start;
  const { form, submit, pending, message, errors } = useFormAction(
    (answers) => (event && onlyDay ? changeEventDayAction(schoolSlug, event.id, onlyDay, answers) : saveEventAction(schoolSlug, event?.id ?? null, answers)),
    (result) => onSaved(result.days),
  );

  // Until the student picks an end, it moves along with the start: one hour at first.
  const [end, setEnd] = useState(start.end);
  const [endPicked, setEndPicked] = useState(false);
  function changeStart(time: string) {
    const length = start.end ? (minutesOf(start.end) || DAY) - minutesOf(start.start) : 60;
    if (time && !endPicked) setEnd(timeOf(Math.min(minutesOf(time) + length, DAY)));
  }

  const [date, setDate] = useState(start.date);
  const savedWeekdays = event?.weekdays ?? [];
  const [repeats, setRepeats] = useState(savedWeekdays.length > 0);
  const [weekdays, setWeekdays] = useState(savedWeekdays.length > 0 ? savedWeekdays : [weekdayOf(start.date)]);
  function changeDate(day: string) {
    // Not a real day yet, while someone is typing it.
    if (!isCalendarDay(day)) return;
    if (weekdays.length === 1 && weekdays[0] === weekdayOf(date)) setWeekdays([weekdayOf(day)]);
    setDate(day);
  }

  const time = { idPrefix: "event", clearable: false };
  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4.5 p-5 sm:p-6.5">
      <h2 id="event-heading" className="pr-10 text-[1.4375rem] leading-tight font-bold text-balance">
        {onlyDay ? `Change only ${formatDay(onlyDay)}` : event ? "Change event" : "Add event"}
      </h2>
      {message ? <Notice tone="danger">{message}</Notice> : null}

      <TextField idPrefix="event" name="title" label="Title" maxLength={80} defaultValue={event?.title} error={errors.title} />
      <ChipField idPrefix="event" name="kind" label="What kind?" options={KIND_OPTIONS} defaultValue={event?.kind} error={errors.kind} />
      <TextField idPrefix="event" name="date" type="date" label="Day" className="sm:w-66" defaultValue={start.date} onChange={changeDate} error={errors.date} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TimeField {...time} name="start_time" label="Starts at" defaultValue={start.start} onChange={changeStart} error={errors.start_time} />
        <TimeField {...time} key={end} name="end_time" label="Ends at" defaultValue={end} onChange={() => setEndPicked(true)} error={errors.end_time} />
      </div>

      {onlyDay ? null : (
        <div className="space-y-3">
          <ChipField idPrefix="event" name="repeats" label="Does it repeat?" options={REPEAT_OPTIONS} defaultValue={repeats ? "yes" : "no"} onChange={(answer) => setRepeats(answer === "yes")} />
          {repeats ? (
            <div className="space-y-3.5 rounded-xl border border-line bg-canvas p-4">
              <div className="space-y-1.5">
                <WeekdayField idPrefix="event" name="weekdays" label="On these days" days={SUNDAY_FIRST} selected={weekdays} onChange={setWeekdays} error={errors.weekdays} />
                {weekdays.length > 0 ? (
                  <p aria-live="polite" className="text-sm text-ink-muted">
                    {repeatText({ weekdays, until: null })}, starting {formatPlainDate(firstDayFrom(date, weekdays))}
                  </p>
                ) : null}
              </div>
              <TextField idPrefix="event" name="until" type="date" label="Until (optional)" className="sm:w-60" defaultValue={event?.until} error={errors.until} />
            </div>
          ) : null}
        </div>
      )}

      <TextField idPrefix="event" name="location" label="Location (optional)" maxLength={120} defaultValue={event?.location} error={errors.location} />
      <div className="flex gap-2.5 pt-1">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className={buttonClass("secondary")}>
          Cancel
        </button>
      </div>
    </form>
  );
}
