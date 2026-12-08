"use client";
import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { ChoiceGroup, SelectField, TextField, formDataToObject } from "@/components/forms/fields";
import { TimeField } from "@/components/forms/time-field";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { SEASON_OPTIONS } from "@/lib/activities/catalog";
import {
  ATTENDANCE_OPTIONS,
  PRECISION_OPTIONS,
  RECURRENCE_OPTIONS,
  WEEKDAYS,
  describeMeeting,
  type Meeting,
} from "@/lib/activities/schedule";
import { issuesToErrors, meetingSchema } from "@/lib/validation/schedule";
import { deleteMeetingAction, saveMeetingAction } from "./actions";
import { rowStatusText, useRowAutosave } from "./use-row-autosave";

type Props = {
  schoolSlug: string;
  activityId: string;
  meetings: Meeting[];
  yearStart: string;
  yearEnd: string;
};

export function MeetingEditor({ schoolSlug, activityId, meetings, yearStart, yearEnd }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(meetings.length === 0 ? "new" : null);
  // Id given to the "new" row once it auto-saves, so it isn't also listed while still open.
  const [newRowId, setNewRowId] = useState<string | null>(null);
  const [flash, setFlash] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function remove(id: string) {
    if (!window.confirm("Remove this meeting time?")) return;
    startTransition(async () => {
      const res = await deleteMeetingAction(schoolSlug, activityId, id).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setFlash(res);
      if (res.ok) router.refresh();
    });
  }

  function close() {
    setEditing(null);
    setNewRowId(null);
    router.refresh();
  }

  const listed = editing === "new" ? meetings.filter((m) => m.id !== newRowId) : meetings;

  return (
    <div className="space-y-4">
      {flash ? <Notice tone={flash.ok ? "success" : "danger"}>{flash.message}</Notice> : null}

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
                      {[d.recurrence !== "It varies" ? d.recurrence : null, d.dates, d.location, d.attendance, d.precisionNote].filter(Boolean).join(" · ")}
                    </p>
                    {d.notes ? <p className="text-sm">{d.notes}</p> : null}
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className={buttonClass("secondary", "sm")} onClick={() => setEditing(m.id)}>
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
        <button
          type="button"
          className={buttonClass("secondary")}
          onClick={() => {
            setFlash(null);
            setEditing("new");
          }}
        >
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
  const [varies, setVaries] = useState(meeting?.recurrence_type === "VARIES");
  // The notes box moves up when it becomes required, so keep what was typed in it.
  const [notes, setNotes] = useState(meeting?.notes ?? "");
  const idPrefix = meeting ? `m-${meeting.id.slice(0, 8)}` : "m-new";

  const read = useCallback(() => (formRef.current ? formDataToObject(new FormData(formRef.current), ["weekdays"]) : {}), []);
  const validate = useCallback((values: Record<string, unknown>) => {
    const result = meetingSchema.safeParse(values);
    return result.success ? {} : issuesToErrors(result.error.issues);
  }, []);
  const save = useCallback(
    async (id: string | null, values: Record<string, unknown>) => {
      const res = await saveMeetingAction(schoolSlug, activityId, id, values);
      if (res.ok && res.id) onSaved?.(res.id);
      return res;
    },
    [activityId, onSaved, schoolSlug],
  );
  const { id, status, errors, schedule, finish } = useRowAutosave({ initialId: meeting?.id ?? null, read, validate, save });
  const statusText = rowStatusText(status);

  async function done() {
    if (await finish()) onDone();
  }

  const notesField = (
    <TextField
      idPrefix={idPrefix}
      textarea
      name="notes"
      label={varies ? "How does the schedule vary?" : "Notes (optional)"}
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
      onChange={schedule}
      onSubmit={(e) => {
        e.preventDefault();
        void done();
      }}
      noValidate
      className="space-y-4"
      aria-label={meeting ? "Edit meeting time" : "Add a meeting time"}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{meeting ? "Edit meeting time" : "Add a meeting time"}</h3>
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
          setNotes(String(read().notes ?? ""));
          setVaries(value === "VARIES");
        }}
        error={errors.recurrence_type}
      />
      {!varies ? (
        <>
          <ChoiceGroup
            idPrefix={idPrefix}
            type="checkbox"
            name="weekdays"
            label="Days"
            required
            inline
            options={WEEKDAYS.map((d) => ({ value: String(d.value), label: d.short }))}
            defaultValue={(meeting?.weekdays ?? []).map(String)}
            error={errors.weekdays}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TimeField idPrefix={idPrefix} name="start_time" label="Start time" required defaultValue={meeting?.start_time?.slice(0, 5)} error={errors.start_time} />
            <TimeField idPrefix={idPrefix} name="end_time" label="End time" required defaultValue={meeting?.end_time?.slice(0, 5)} error={errors.end_time} />
          </div>
        </>
      ) : (
        notesField
      )}
      <TextField idPrefix={idPrefix} name="title" label="Name (optional)" help='For example "Practice" or "Build sessions".' defaultValue={meeting?.title} maxLength={80} error={errors.title} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField idPrefix={idPrefix} type="date" name="start_date" label="First date" help="Leave as the school year unless this schedule is seasonal." defaultValue={meeting ? meeting.start_date : yearStart} error={errors.start_date} />
        <TextField idPrefix={idPrefix} type="date" name="end_date" label="Last date" defaultValue={meeting ? meeting.end_date : yearEnd} error={errors.end_date} />
      </div>
      <SelectField idPrefix={idPrefix} name="season" label="Season (optional)" placeholder="Not seasonal" options={SEASON_OPTIONS} defaultValue={meeting?.season} error={errors.season} />
      <TextField idPrefix={idPrefix} name="location" label="Location" defaultValue={meeting?.location} maxLength={200} error={errors.location} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="attendance_requirement" label="Is attendance required?" inline options={ATTENDANCE_OPTIONS} defaultValue={meeting?.attendance_requirement ?? "REQUIRED"} error={errors.attendance_requirement} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="schedule_precision" label="How exact are these times?" options={PRECISION_OPTIONS} defaultValue={meeting?.schedule_precision ?? "EXACT"} error={errors.schedule_precision} />
      {varies ? null : notesField}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={buttonClass("primary")}>
          Done
        </button>
        {!id ? (
          <button type="button" className={buttonClass("ghost")} onClick={onDone}>
            Discard
          </button>
        ) : null}
      </div>
    </form>
  );
}
