"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import clsx from "clsx";
import { ChoiceGroup, SelectField, TextField, formDataToObject } from "@/components/forms/fields";
import { TimeField } from "@/components/forms/time-field";
import { saveStatusText, useAutosave } from "@/components/forms/use-autosave";
import { useFocusAfter } from "@/components/forms/use-focus-after";
import { ActionNotice } from "@/components/ui/action-notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { addDays, utcToZoned } from "@/lib/dates/zoned";
import {
  ATTENDANCE_OPTIONS,
  EVENT_STATUS_OPTIONS,
  EVENT_TYPE_OPTIONS,
  eventTypeLabel,
  formatEventWhen,
  upcomingEvents,
  type ActivityEvent,
} from "@/lib/activities/schedule";
import { eventSchema, issuesToErrors } from "@/lib/validation/schedule";
import { deleteEventAction, saveEventAction } from "./actions";

type Props = { schoolSlug: string; activityId: string; events: ActivityEvent[]; timeZone: string; today: string };

const ADD_BUTTON = "add-event";
const editButtonId = (row: string) => `edit-event-${row}`;
const headingId = (row: string) => `event-form-${row}`;

export function EventEditor({ schoolSlug, activityId, events, timeZone, today }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  // Id given to the "new" event once it auto-saves, so it isn't also listed while still open.
  const [newRowId, setNewRowId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const focusAfter = useFocusAfter();

  const shown = editing === "new" ? events.filter((e) => e.id !== newRowId) : events;
  const upcoming = upcomingEvents(shown, timeZone, today);
  const past = shown.filter((e) => !upcoming.includes(e));

  function remove(id: string) {
    if (!window.confirm("Remove this event?")) return;
    startTransition(async () => {
      const res = await deleteEventAction(schoolSlug, activityId, id).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setFlash(res);
      if (!res.ok) return;
      focusAfter(ADD_BUTTON);
      router.refresh();
    });
  }

  function open(row: string) {
    setFlash(null);
    setEditing(row);
    focusAfter(headingId(row));
  }

  const done = () => {
    focusAfter(editing === "new" || editing === null ? ADD_BUTTON : editButtonId(editing));
    setEditing(null);
    setNewRowId(null);
    router.refresh();
  };

  const renderList = (list: ActivityEvent[], label: string) => (
    <ul className="space-y-3" aria-label={label}>
      {list.map((e) => (
        <li key={e.id} className={`${cardClass} p-4`}>
          {editing === e.id ? (
            <EventForm key={e.id} {...{ schoolSlug, activityId, timeZone, today }} event={e} onDone={done} />
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-semibold">
                  <span className={clsx(e.event_status === "CANCELLED" && "line-through")}>{e.title}</span>{" "}
                  <span className="text-sm font-normal text-ink-muted">({eventTypeLabel(e.event_type)})</span>
                </p>
                <p>{formatEventWhen(e, timeZone)}</p>
                <p className="text-sm text-ink-muted">
                  {[
                    e.location,
                    e.attendance_requirement === "REQUIRED" ? "Required" : e.attendance_requirement === "OPTIONAL" ? "Optional" : "Attendance varies",
                    e.event_status !== "CONFIRMED" ? (e.event_status === "TENTATIVE" ? "Tentative" : "Cancelled") : null,
                    e.show_on_calendar ? null : "Hidden from student calendars",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" id={editButtonId(e.id)} className={buttonClass("secondary", "sm")} onClick={() => open(e.id)}>
                  Edit <span className="sr-only">{e.title}</span>
                </button>
                <button type="button" disabled={pending} className={buttonClass("danger", "sm")} onClick={() => remove(e.id)}>
                  Remove <span className="sr-only">{e.title}</span>
                </button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-4">
      <ActionNotice note={flash} />
      <p className="text-sm text-ink-muted">
        Times are in the school&apos;s time zone ({timeZone.replace(/_/g, " ")}). Tryouts, auditions and application deadlines also
        tell students when they can join.
      </p>

      {upcoming.length === 0 && editing !== "new" ? <p className="text-ink-muted">No upcoming events.</p> : null}
      {upcoming.length > 0 ? renderList(upcoming, "Upcoming events") : null}

      {editing === "new" ? (
        <div className={`${cardClass} p-4`}>
          <EventForm {...{ schoolSlug, activityId, timeZone, today }} event={null} onSaved={setNewRowId} onDone={done} />
        </div>
      ) : (
        <button type="button" id={ADD_BUTTON} className={buttonClass("secondary")} onClick={() => open("new")}>
          + Add an event
        </button>
      )}

      {past.length > 0 ? (
        <details className="space-y-3">
          <summary className="cursor-pointer py-2 font-medium">Past events ({past.length})</summary>
          <div className="mt-3">{renderList(past, "Past events")}</div>
        </details>
      ) : null}
    </div>
  );
}

function EventForm({
  schoolSlug,
  activityId,
  timeZone,
  today,
  event,
  onSaved,
  onDone,
}: {
  schoolSlug: string;
  activityId: string;
  timeZone: string;
  today: string;
  event: ActivityEvent | null;
  onSaved?: (id: string) => void;
  onDone: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const idPrefix = event ? `e-${event.id.slice(0, 8)}` : "e-new";

  const start = event ? utcToZoned(event.starts_at, timeZone) : null;
  const end = event?.ends_at ? utcToZoned(event.ends_at, timeZone) : null;
  const endDate = event?.all_day && end ? addDays(end.date, -1) : end?.date;

  const { id, status, errors, schedule, finish, discard } = useAutosave({
    initialId: event?.id ?? null,
    read() {
      if (!formRef.current) return null;
      const formData = new FormData(formRef.current);
      const values = formDataToObject(formData);
      values.all_day = formData.get("all_day") === "on";
      values.show_on_calendar = formData.get("show_on_calendar") === "on";
      return values;
    },
    validate(values) {
      const result = eventSchema(timeZone).safeParse(values);
      return result.success ? {} : issuesToErrors(result.error.issues);
    },
    async save(id, values) {
      const res = await saveEventAction(schoolSlug, activityId, id, values);
      if (res.ok && res.id) onSaved?.(res.id);
      return res;
    },
  });
  const statusText = saveStatusText(status);

  async function finishEditing() {
    if (await finish()) onDone();
  }
  async function discardNew() {
    const saved = await discard();
    if (saved) await deleteEventAction(schoolSlug, activityId, saved).catch(() => null);
    onDone();
  }

  // Required answers come first; everything after them is optional or already filled in.
  return (
    <form
      ref={formRef}
      onChange={schedule}
      onSubmit={(e) => {
        e.preventDefault();
        void finishEditing();
      }}
      noValidate
      className="space-y-4"
      aria-label={event ? "Edit event" : "Add an event"}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={headingId(event?.id ?? "new")} tabIndex={-1} className="scroll-mt-4 font-semibold outline-none">
          {event ? "Edit event" : "Add an event"}
        </h3>
        <p role="status" aria-live="polite" className={clsx("text-sm font-medium", statusText.tone)} data-testid="row-save-status">
          {statusText.text}
        </p>
      </div>
      <TextField idPrefix={idPrefix} name="title" label="Event title" required defaultValue={event?.title} maxLength={120} error={errors.title} />
      <SelectField idPrefix={idPrefix} name="event_type" label="Type" required placeholder="Choose…" options={EVENT_TYPE_OPTIONS} defaultValue={event?.event_type} error={errors.event_type} />
      <TextField idPrefix={idPrefix} type="date" name="date" label="Date" required defaultValue={start?.date ?? today} error={errors.date} />
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="all_day" defaultChecked={allDay} onChange={(e) => setAllDay(e.currentTarget.checked)} className="size-4 accent-[var(--color-brand)]" />
        <span className="font-medium">All day</span>
      </label>
      {!allDay ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TimeField idPrefix={idPrefix} name="start_time" label="Start time" required defaultValue={event && !event.all_day ? start?.time : ""} error={errors.start_time} />
          <TimeField idPrefix={idPrefix} name="end_time" label="End time (optional)" defaultValue={event && !event.all_day ? end?.time : ""} error={errors.end_time} onClear={schedule} />
        </div>
      ) : null}
      <TextField idPrefix={idPrefix} type="date" name="end_date" label="End date (if more than one day)" defaultValue={endDate !== start?.date ? endDate : ""} error={errors.end_date} />
      <TextField idPrefix={idPrefix} name="location" label="Location" defaultValue={event?.location} maxLength={200} error={errors.location} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="attendance_requirement" label="Is attendance required?" inline options={ATTENDANCE_OPTIONS} defaultValue={event?.attendance_requirement ?? "REQUIRED"} error={errors.attendance_requirement} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="event_status" label="Status" inline options={EVENT_STATUS_OPTIONS} defaultValue={event?.event_status ?? "CONFIRMED"} error={errors.event_status} />
      <TextField idPrefix={idPrefix} textarea name="description" label="Description (optional)" defaultValue={event?.description} maxLength={2000} error={errors.description} />
      <TextField idPrefix={idPrefix} type="url" name="external_url" label="Link (optional)" defaultValue={event?.external_url} error={errors.external_url} />
      <TextField idPrefix={idPrefix} name="travel_note" label="Travel note (optional)" help="For example: bus leaves at 6:30 AM." defaultValue={event?.travel_note} maxLength={500} error={errors.travel_note} />
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="show_on_calendar" defaultChecked={event?.show_on_calendar ?? true} className="size-4 accent-[var(--color-brand)]" />
        <span className="font-medium">Show on student calendars</span>
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={buttonClass("primary")}>
          Done
        </button>
        {!id ? (
          <button type="button" className={buttonClass("ghost")} onClick={() => void discardNew()}>
            Discard
          </button>
        ) : null}
      </div>
    </form>
  );
}
