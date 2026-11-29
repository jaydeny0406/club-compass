"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { ChoiceGroup, SelectField, TextField, formDataToObject } from "@/components/forms/fields";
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
import { deleteMeetingAction, saveMeetingAction } from "./actions";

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

  return (
    <div className="space-y-4">
      {flash ? <Notice tone={flash.ok ? "success" : "danger"}>{flash.message}</Notice> : null}

      {meetings.length === 0 && editing !== "new" ? (
        <p className="text-ink-muted">No meeting times yet.</p>
      ) : null}

      <ul className="space-y-3" aria-label="Meeting times">
        {meetings.map((m) => {
          const d = describeMeeting(m);
          return (
            <li key={m.id} className={`${cardClass} p-4`}>
              {editing === m.id ? (
                <MeetingForm
                  key={m.id}
                  schoolSlug={schoolSlug}
                  activityId={activityId}
                  meeting={m}
                  yearStart={yearStart}
                  yearEnd={yearEnd}
                  onDone={(message) => {
                    setEditing(null);
                    setFlash({ ok: true, message });
                    router.refresh();
                  }}
                  onCancel={() => setEditing(null)}
                />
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
          <MeetingForm
            schoolSlug={schoolSlug}
            activityId={activityId}
            meeting={null}
            yearStart={yearStart}
            yearEnd={yearEnd}
            onDone={(message) => {
              setEditing(null);
              setFlash({ ok: true, message });
              router.refresh();
            }}
            onCancel={meetings.length > 0 ? () => setEditing(null) : undefined}
          />
        </div>
      ) : (
        <button type="button" className={buttonClass("secondary")} onClick={() => { setFlash(null); setEditing("new"); }}>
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
  onDone,
  onCancel,
}: {
  schoolSlug: string;
  activityId: string;
  meeting: Meeting | null;
  yearStart: string;
  yearEnd: string;
  onDone: (message: string) => void;
  onCancel?: () => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [varies, setVaries] = useState(meeting?.recurrence_type === "VARIES");
  const [pending, startTransition] = useTransition();
  const idPrefix = meeting ? `m-${meeting.id.slice(0, 8)}` : "m-new";

  function submit(formData: FormData) {
    const values = formDataToObject(formData, ["weekdays"]);
    startTransition(async () => {
      const res = await saveMeetingAction(schoolSlug, activityId, meeting?.id ?? null, values).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      if (res.ok) onDone(res.message);
      else {
        setErrors("errors" in res && res.errors ? res.errors : {});
        setMessage(res.message);
      }
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
      noValidate className="space-y-4" aria-label={meeting ? "Edit meeting time" : "Add a meeting time"}>
      <h3 className="font-semibold">{meeting ? "Edit meeting time" : "Add a meeting time"}</h3>
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <TextField idPrefix={idPrefix} name="title" label="Name (optional)" help='For example "Practice" or "Build sessions".' defaultValue={meeting?.title} maxLength={80} error={errors.title} />
      <ChoiceGroup
        idPrefix={idPrefix}
        type="radio"
        name="recurrence_type"
        label="How often?"
        inline
        options={RECURRENCE_OPTIONS}
        defaultValue={meeting?.recurrence_type ?? "WEEKLY"}
        onChange={(value, checked) => checked && setVaries(value === "VARIES")}
        error={errors.recurrence_type}
      />
      {!varies ? (
        <>
          <ChoiceGroup
            idPrefix={idPrefix}
            type="checkbox"
            name="weekdays"
            label="Days"
            inline
            options={WEEKDAYS.map((d) => ({ value: String(d.value), label: d.short }))}
            defaultValue={(meeting?.weekdays ?? []).map(String)}
            error={errors.weekdays}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField idPrefix={idPrefix} type="time" name="start_time" label="Start time" defaultValue={meeting?.start_time?.slice(0, 5)} error={errors.start_time} />
            <TextField idPrefix={idPrefix} type="time" name="end_time" label="End time" defaultValue={meeting?.end_time?.slice(0, 5)} error={errors.end_time} />
          </div>
        </>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField idPrefix={idPrefix} type="date" name="start_date" label="First date" help="Leave as the school year unless this schedule is seasonal." defaultValue={meeting ? meeting.start_date : yearStart} error={errors.start_date} />
        <TextField idPrefix={idPrefix} type="date" name="end_date" label="Last date" defaultValue={meeting ? meeting.end_date : yearEnd} error={errors.end_date} />
      </div>
      <SelectField idPrefix={idPrefix} name="season" label="Season (optional)" placeholder="Not seasonal" options={SEASON_OPTIONS} defaultValue={meeting?.season} error={errors.season} />
      <TextField idPrefix={idPrefix} name="location" label="Location" defaultValue={meeting?.location} maxLength={200} error={errors.location} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="attendance_requirement" label="Is attendance required?" inline options={ATTENDANCE_OPTIONS} defaultValue={meeting?.attendance_requirement ?? "REQUIRED"} error={errors.attendance_requirement} />
      <ChoiceGroup idPrefix={idPrefix} type="radio" name="schedule_precision" label="How exact are these times?" options={PRECISION_OPTIONS} defaultValue={meeting?.schedule_precision ?? "EXACT"} error={errors.schedule_precision} />
      <TextField
        idPrefix={idPrefix}
        textarea
        name="notes"
        label={varies ? "How does the schedule vary?" : "Notes (optional)"}
        defaultValue={meeting?.notes}
        maxLength={1000}
        error={errors.notes}
      />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {pending ? "Saving…" : meeting ? "Save meeting time" : "Add meeting time"}
        </button>
        {onCancel ? (
          <button type="button" className={buttonClass("ghost")} onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
