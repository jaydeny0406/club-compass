"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { ChoiceGroup, SelectField, TextField, formDataToObject } from "@/components/forms/fields";
import { TimeField } from "@/components/forms/time-field";
import { saveStatusText, useAutosave } from "@/components/forms/use-autosave";
import { useFocusAfter } from "@/components/forms/use-focus-after";
import { ActionNotice } from "@/components/ui/action-notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { SEASON_OPTIONS } from "@/lib/activities/catalog";
import {
  ATTENDANCE_OPTIONS,
  MONTH_WEEK_OPTIONS,
  PRECISION_OPTIONS,
  RECURRENCE_OPTIONS,
  WEEKDAYS,
  describeMeeting,
  lacksEndTime,
  type Meeting,
  type RecurrenceType,
} from "@/lib/activities/schedule";
import { issuesToErrors, meetingSchema, meetingWithoutEndSchema } from "@/lib/validation/schedule";
import { deleteMeetingAction, saveMeetingAction } from "./actions";

type Props = {
  schoolSlug: string;
  activityId: string;
  meetings: Meeting[];
  yearStart: string;
  yearEnd: string;
};

const ADD_BUTTON = "add-meeting";
const editButtonId = (row: string) => `edit-meeting-${row}`;
const headingId = (row: string) => `meeting-form-${row}`;

export function MeetingEditor({ schoolSlug, activityId, meetings, yearStart, yearEnd }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(meetings.length === 0 ? "new" : null);
  // Id given to the "new" row once it auto-saves, so it isn't also listed while still open.
  const [newRowId, setNewRowId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const focusAfter = useFocusAfter();

  function remove(id: string) {
    if (!window.confirm("Remove this meeting time?")) return;
    startTransition(async () => {
      const res = await deleteMeetingAction(schoolSlug, activityId, id).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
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

  function close() {
    focusAfter(editing === "new" || editing === null ? ADD_BUTTON : editButtonId(editing));
    setEditing(null);
    setNewRowId(null);
    router.refresh();
  }

  const listed = editing === "new" ? meetings.filter((m) => m.id !== newRowId) : meetings;

  return (
    <div className="space-y-4">
      <ActionNotice note={flash} />

      {listed.length === 0 && editing !== "new" ? <p className="text-ink-muted">No meeting times yet.</p> : null}

      <ul className="space-y-3" aria-label="Meeting times">
        {listed.map((m) => {
          const d = describeMeeting(m);
          return (
            <li key={m.id} className={`${cardClass} p-4`}>
              {editing === m.id ? (
                <MeetingForm key={m.id} {...{ schoolSlug, activityId, yearStart, yearEnd }} meeting={m} onDone={close} />
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="font-semibold">{d.title}</p>
                    <p>{d.when}</p>
                    <p className="text-sm text-ink-muted">
                      {[d.recurrence, d.dates, d.location, d.attendance, d.precisionNote].filter(Boolean).join(" · ")}
                    </p>
                    {d.notes ? <p className="text-sm">{d.notes}</p> : null}
                    {lacksEndTime(m) ? (
                      <p className="text-sm font-semibold text-warning-ink">
                        <span aria-hidden="true">! </span>
                        No end time yet. Students only see when it starts.
                      </p>
                    ) : null}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" id={editButtonId(m.id)} className={buttonClass("secondary", "sm")} onClick={() => open(m.id)}>
                      Edit <span className="sr-only">{d.title}</span>
                    </button>
                    <button type="button" disabled={pending} className={buttonClass("danger", "sm")} onClick={() => remove(m.id)}>
                      Remove <span className="sr-only">{d.title}</span>
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {editing === "new" ? (
        <div className={`${cardClass} p-4`}>
          <MeetingForm {...{ schoolSlug, activityId, yearStart, yearEnd }} meeting={null} onSaved={setNewRowId} onDone={close} />
        </div>
      ) : (
        <button type="button" id={ADD_BUTTON} className={buttonClass("secondary")} onClick={() => open("new")}>
          + Add a meeting time
        </button>
      )}
    </div>
  );
}

function MeetingForm({
  schoolSlug,
  activityId,
  meeting,
  yearStart,
  yearEnd,
  onSaved,
  onDone,
}: {
  schoolSlug: string;
  activityId: string;
  meeting: Meeting | null;
  yearStart: string;
  yearEnd: string;
  onSaved?: (id: string) => void;
  onDone: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [recurrence, setRecurrence] = useState<RecurrenceType>(meeting?.recurrence_type ?? "WEEKLY");
  const varies = recurrence === "VARIES";
  const monthly = recurrence === "MONTHLY";
  // The notes box moves up when it becomes required, so keep what was typed in it.
  const [notes, setNotes] = useState(meeting?.notes ?? "");
  // A monthly meeting can be explained in the notes instead of choosing a day and time.
  const [hasNotes, setHasNotes] = useState(notes.trim() !== "");
  const timesRequired = !(monthly && hasNotes);
  const idPrefix = meeting ? `m-${meeting.id.slice(0, 8)}` : "m-new";
  // It came from the school's document without an end time, so other changes can still be saved.
  const endTimeOptional = meeting !== null && lacksEndTime(meeting);

  const read = () => formRef.current && formDataToObject(new FormData(formRef.current), ["weekdays", "month_weeks"]);
  const typedNotes = () => String(read()?.notes ?? "");
  const { id, status, errors, schedule, finish, discard } = useAutosave({
    initialId: meeting?.id ?? null,
    read,
    validate(values) {
      const result = (endTimeOptional ? meetingWithoutEndSchema : meetingSchema).safeParse(values);
      return result.success ? {} : issuesToErrors(result.error.issues);
    },
    async save(id, values) {
      const res = await saveMeetingAction(schoolSlug, activityId, id, values);
      if (res.ok && res.id) onSaved?.(res.id);
      return res;
    },
  });
  const statusText = saveStatusText(status);

  async function done() {
    if (await finish()) onDone();
  }
  async function discardNew() {
    const saved = await discard();
    if (saved) await deleteMeetingAction(schoolSlug, activityId, saved).catch(() => null);
    onDone();
  }

  const notesField = (
    <TextField
      idPrefix={idPrefix}
      textarea
      name="notes"
      label={varies ? "How does the schedule vary?" : "Notes (optional)"}
      help={monthly ? "If the date changes every month, you can explain it here instead of choosing a day and time." : undefined}
      required={varies}
      defaultValue={notes}
      maxLength={1000}
      error={errors.notes}
    />
  );

  // Required answers come first; everything after them is optional or already filled in.
  return (
    <form
      ref={formRef}
      onChange={() => {
        setHasNotes(typedNotes().trim() !== "");
        schedule();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void done();
      }}
      noValidate
      className="space-y-4"
      aria-label={meeting ? "Edit meeting time" : "Add a meeting time"}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={headingId(meeting?.id ?? "new")} tabIndex={-1} className="scroll-mt-4 font-semibold outline-none">
          {meeting ? "Edit meeting time" : "Add a meeting time"}
        </h3>
        <p role="status" aria-live="polite" className={clsx("text-sm font-medium", statusText.tone)} data-testid="row-save-status">
          {statusText.text}
        </p>
      </div>
      <ChoiceGroup
        idPrefix={idPrefix}
        type="radio"
        name="recurrence_type"
        label="How often?"
        required
        inline
        options={RECURRENCE_OPTIONS}
        defaultValue={meeting?.recurrence_type ?? "WEEKLY"}
        onChange={(value, checked) => {
          if (!checked) return;
          setNotes(typedNotes());
          setRecurrence(value as RecurrenceType);
        }}
        error={errors.recurrence_type}
      />
      {!varies ? (
        <>
          {monthly ? (
            <ChoiceGroup
              idPrefix={idPrefix}
              type="checkbox"
              name="month_weeks"
              label="Which week of the month?"
              help="Leave these empty if it changes from month to month."
              inline
              options={MONTH_WEEK_OPTIONS.map((w) => ({ value: String(w.value), label: w.label }))}
              defaultValue={(meeting?.month_weeks ?? []).map(String)}
              error={errors.month_weeks}
            />
          ) : null}
          <ChoiceGroup
            idPrefix={idPrefix}
            type="checkbox"
            name="weekdays"
            label="Days"
            required={timesRequired}
            inline
            options={WEEKDAYS.map((d) => ({ value: String(d.value), label: d.short }))}
            defaultValue={(meeting?.weekdays ?? []).map(String)}
            error={errors.weekdays}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TimeField idPrefix={idPrefix} name="start_time" label="Start time" required={timesRequired} defaultValue={meeting?.start_time?.slice(0, 5)} error={errors.start_time} />
            <TimeField idPrefix={idPrefix} name="end_time" label="End time" required={timesRequired && !endTimeOptional} onClear={schedule} defaultValue={meeting?.end_time?.slice(0, 5)} error={errors.end_time} />
          </div>
          {endTimeOptional ? <p className="text-sm text-warning">The school’s document didn’t give an end time. Add it here if you know it.</p> : null}
          {monthly ? notesField : null}
        </>
      ) : (
        notesField
      )}
      <TextField idPrefix={idPrefix} name="title" label="Name (optional)" help='For example "Practice" or "Build sessions".' defaultValue={meeting?.title} maxLength={80} error={errors.title} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField idPrefix={idPrefix} type="date" name="start_date" label="First date" help={recurrence === "BIWEEKLY" ? "Enter the day of the first meeting, so students’ calendars show the right weeks." : "Leave as the school year unless this schedule is seasonal."} defaultValue={meeting ? meeting.start_date : yearStart} error={errors.start_date} />
        <TextField idPrefix={idPrefix} type="date" name="end_date" label="Last date" defaultValue={meeting ? meeting.end_date : yearEnd} error={errors.end_date} />
      </div>
      <SelectField idPrefix={idPrefix} name="season" label="Season (optional)" placeholder="Not seasonal" options={SEASON_OPTIONS} defaultValue={meeting?.season} error={errors.season} />
      <TextField idPrefix={idPrefix} name="location" label="Location" defaultValue={meeting?.location} maxLength={200} error={errors.location} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="attendance_requirement" label="Is attendance required?" inline options={ATTENDANCE_OPTIONS} defaultValue={meeting?.attendance_requirement ?? "REQUIRED"} error={errors.attendance_requirement} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="schedule_precision" label="How exact are these times?" options={PRECISION_OPTIONS} defaultValue={meeting?.schedule_precision ?? "EXACT"} error={errors.schedule_precision} />
      {varies || monthly ? null : notesField}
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
