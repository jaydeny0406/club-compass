import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ChipField, WeekdayField } from "@/components/forms/chip-fields";
import { TextField } from "@/components/forms/fields";
import { TimeField } from "@/components/forms/time-field";
import { saveStatusText, useAutosave } from "@/components/forms/use-autosave";
import { focusFirstProblem } from "@/components/forms/use-form-action";
import { buttonClass } from "@/components/ui/styles";
import { firstDayFrom, stillSkipped, type OwnEvent } from "@/lib/calendar/items";
import { EVENT_KINDS, kindColors } from "@/lib/calendar/kinds";
import { formatDay, isCalendarDay, weekdayOf } from "@/lib/calendar/week";
import { repeatText } from "@/lib/calendar/words";
import { minutesOf, timeOf } from "@/lib/dates/time-step";
import { formatPlainDate } from "@/lib/dates/zoned";
import { changeEventDayAction, deleteEventAction, saveEventAction, type SaveEventResult } from "./actions";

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
/** Every save goes through the calendar, also the one that happens when the window closes. So it knows when its events are old. */
export type SaveEvent = (send: () => Promise<SaveEventResult>) => Promise<SaveEventResult>;

type Props = {
  schoolSlug: string;
  start: EventStart;
  onSave: SaveEvent;
  /** Something didn't work, and the window is closed by now. */
  onLost: (text: string) => void;
  onClose: () => void;
};

const KIND_OPTIONS = EVENT_KINDS.map(({ value, label }) => ({ value, label, colors: kindColors(value) }));
const REPEAT_OPTIONS = [
  { value: "no", label: "No, just once" },
  { value: "yes", label: "Yes, every week" },
];
const SUNDAY_FIRST = [7, 1, 2, 3, 4, 5, 6];
const DAY = 24 * 60;

/** There is no Save button: an event is saved as soon as it has a title, a day and its times. */
export function EventForm({ schoolSlug, start, onSave, onLost, onClose }: Props) {
  const { event, onlyDay } = start;
  const form = useRef<HTMLFormElement>(null);
  const { id, status, errors, schedule, finish, discard, hasChanges } = useAutosave({
    // The first change to "only this day" makes it an event of its own.
    initialId: onlyDay ? null : (event?.id ?? null),
    read: () => form.current && new FormData(form.current),
    save: (id, answers) => onSave(() => (event && onlyDay && !id ? changeEventDayAction(schoolSlug, event.id, onlyDay, answers) : saveEventAction(schoolSlug, id, answers))),
    remove: (id) => deleteEventAction(schoolSlug, id, null),
    onLost,
  });
  const statusText = saveStatusText(status);
  useEffect(() => focusFirstProblem(form.current), [errors]);

  async function done() {
    // An event that was only looked at stays as it is.
    if ((event && !hasChanges()) || (await finish())) onClose();
  }
  async function removeNew() {
    if (await discard()) onClose();
  }

  // Until someone picks an end, it moves along with the start: one hour at first.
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
  // Nobody sees them here, but someone who presses "No, just once" and changes their mind wants them back.
  const skipped = event ? stillSkipped(event.skipped, date, event.date) : [];

  const time = { idPrefix: "event", clearable: false };
  return (
    <form
      ref={form}
      onChange={schedule}
      onSubmit={(e) => {
        e.preventDefault();
        void done();
      }}
      noValidate
    >
      <div className="space-y-4.5 p-5 sm:p-6.5">
        <h2 id="event-heading" className="pr-10 text-[1.4375rem] leading-tight font-bold text-balance">
          {onlyDay ? `Change only ${formatDay(onlyDay)}` : event ? "Change event" : "Add event"}
        </h2>

        <TextField idPrefix="event" name="title" label="Title" maxLength={80} defaultValue={event?.title} error={errors.title} />
        <ChipField idPrefix="event" name="kind" label="What kind?" options={KIND_OPTIONS} defaultValue={event?.kind ?? "OTHER"} error={errors.kind} />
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
                      {repeatText({ weekdays, until: null })}, starting {formatPlainDate(firstDayFrom(date, weekdays, skipped))}
                    </p>
                  ) : null}
                </div>
                <TextField idPrefix="event" name="until" type="date" label="Until (optional)" className="sm:w-60" defaultValue={event?.until} error={errors.until} />
                {skipped.map((day) => (
                  <input key={day} type="hidden" name="skipped" value={day} />
                ))}
              </div>
            ) : null}
          </div>
        )}

        <TextField idPrefix="event" name="location" label="Location (optional)" maxLength={120} defaultValue={event?.location} error={errors.location} />
      </div>

      {/* Always in view, so it's clear that the event is saved. */}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-x-2.5 gap-y-2 border-t border-line bg-surface px-5 py-3.5 sm:px-6.5">
        <button type="submit" className={buttonClass("primary")}>
          Done
        </button>
        {event ? null : (
          <button type="button" onClick={() => void removeNew()} className={buttonClass(id ? "danger" : "secondary")}>
            {id ? "Delete" : "Cancel"}
          </button>
        )}
        <p role="status" data-testid="event-save-status" className={clsx("min-w-0 flex-1 basis-40 text-sm font-medium", statusText.tone)}>
          {statusText.text}
        </p>
      </div>
    </form>
  );
}
