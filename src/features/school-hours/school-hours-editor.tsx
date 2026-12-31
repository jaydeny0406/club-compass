"use client";
import { useRef, useState, useTransition } from "react";
import { ChipField, WeekdayField } from "@/components/forms/chip-fields";
import { TextField } from "@/components/forms/fields";
import { TimeField } from "@/components/forms/time-field";
import { useFormAction } from "@/components/forms/use-form-action";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { WEEKDAYS, formatTimeRange } from "@/lib/activities/schedule";
import type { DayOff, SchoolHours } from "@/lib/calendar/items";
import { formatDays } from "@/lib/calendar/week";
import { deleteDayOffAction, saveDayOffAction, saveSchoolHoursAction } from "./actions";

type Props = { schoolSlug: string; hours: SchoolHours[]; daysOff: DayOff[] };
/** Which window is open: the hours of these weekdays, or one day off (null for a new one). */
type Open = { weekdays: number[] } | { dayOff: DayOff | null };

const SCHOOL_DAYS = [1, 2, 3, 4, 5];
const OPEN_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
const HEADING = "pr-10 text-[1.4375rem] leading-tight font-bold";
const ROW = "grid grid-cols-[1fr_auto] items-center gap-x-3 border-b border-line py-1.5 sm:grid-cols-[13rem_1fr_auto]";

/** The school day from Monday to Friday, and the days off. Both fill in every student's calendar. */
export function SchoolHoursEditor({ schoolSlug, hours, daysOff }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => dialog.current?.close();

  return (
    <div className="space-y-5">
      <section aria-labelledby="school-day" className={`${cardClass} p-5 sm:px-6`}>
        <h2 id="school-day" className="text-xl font-bold">
          School day
        </h2>
        <p className="text-ink-muted">Monday to Friday. A day can have its own hours, or no school at all.</p>
        {hours.length === 0 ? (
          <div className="mt-4 space-y-3">
            <Notice tone="warning">No hours yet, so calendars don’t show school.</Notice>
            <button type="button" onClick={() => setOpen({ weekdays: SCHOOL_DAYS })} className={buttonClass("primary")}>
              Enter the school’s hours
            </button>
          </div>
        ) : (
          <ul className="mt-3 border-t border-line">
            {WEEKDAYS.filter((d) => SCHOOL_DAYS.includes(d.value)).map(({ value, long }) => {
              const day = hours.find((h) => h.weekday === value);
              return (
                <li key={value} className={ROW}>
                  <span className="font-semibold">{long}</span>
                  <span className="row-start-2 sm:row-start-auto">{day ? formatTimeRange(day.start, day.end) : "No school"}</span>
                  <button type="button" onClick={() => setOpen({ weekdays: [value] })} className={buttonClass("ghost", "sm", "row-span-2 sm:row-span-1")}>
                    Change <span className="sr-only">{long}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="days-off" className={`${cardClass} p-5 sm:px-6`}>
        <h2 id="days-off" className="text-xl font-bold">
          Days off
        </h2>
        <p className="text-ink-muted">On these days, calendars don’t show school or regular club meetings.</p>
        {daysOff.length > 0 ? (
          <ul className="mt-3 border-t border-line">
            {daysOff.map((d) => (
              <li key={d.id} className={ROW}>
                <span className="min-w-0 font-semibold break-words">{d.name}</span>
                <span className="row-start-2 sm:row-start-auto">{formatDays(d.from, d.to)}</span>
                <button type="button" onClick={() => setOpen({ dayOff: d })} className={buttonClass("ghost", "sm", "row-span-2 sm:row-span-1")}>
                  Change <span className="sr-only">{d.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <button type="button" onClick={() => setOpen({ dayOff: null })} className={buttonClass("secondary", "md", "mt-4")}>
          <Icon name="plus" className="text-lg" />
          Add a day off
        </button>
      </section>

      {open ? (
        <Dialog ref={dialog} labelledBy="hours-title" onClose={() => setOpen(null)} className="w-154">
          {"weekdays" in open ? (
            <HoursForm schoolSlug={schoolSlug} hours={hours} weekdays={open.weekdays} onDone={close} />
          ) : (
            <DayOffForm schoolSlug={schoolSlug} dayOff={open.dayOff} onDone={close} />
          )}
          <DialogClose dialog={dialog} />
        </Dialog>
      ) : null}
    </div>
  );
}

function HoursForm({ schoolSlug, hours, weekdays: startDays, onDone }: { schoolSlug: string; hours: SchoolHours[]; weekdays: number[]; onDone: () => void }) {
  const { form, submit, pending, message, errors } = useFormAction((answers) => saveSchoolHoursAction(schoolSlug, answers), onDone);
  const now = hours.find((h) => h.weekday === startDays[0]);
  const [weekdays, setWeekdays] = useState(startDays);
  const [hasSchool, setHasSchool] = useState(now !== undefined || hours.length === 0);
  // A day that had no school so far starts with the hours of another day.
  const { start, end } = now ?? hours[0] ?? { start: "", end: "" };
  const time = { idPrefix: "hours", clearable: false };
  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4.5 p-5 sm:p-6.5">
      <h2 id="hours-title" className={HEADING}>
        School hours
      </h2>
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <WeekdayField idPrefix="hours" name="weekdays" label="For these days" days={SCHOOL_DAYS} selected={weekdays} onChange={setWeekdays} error={errors.weekdays} />
      <ChipField idPrefix="hours" name="open" label="Is there school on these days?" options={OPEN_OPTIONS} defaultValue={hasSchool ? "yes" : "no"} onChange={(answer) => setHasSchool(answer === "yes")} />
      {hasSchool ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TimeField {...time} name="start_time" label="School starts at" emptyPeriod="AM" defaultValue={start} error={errors.start_time} />
          <TimeField {...time} name="end_time" label="School ends at" defaultValue={end} error={errors.end_time} />
        </div>
      ) : null}
      <FormButtons pending={pending} onCancel={onDone} />
    </form>
  );
}

function DayOffForm({ schoolSlug, dayOff, onDone }: { schoolSlug: string; dayOff: DayOff | null; onDone: () => void }) {
  const { form, submit, pending, message, errors } = useFormAction((answers) => saveDayOffAction(schoolSlug, dayOff?.id ?? null, answers), onDone);
  const [problem, setProblem] = useState<string | null>(null);
  const [deleting, startTransition] = useTransition();
  function remove(id: string) {
    if (!window.confirm(`Delete “${dayOff!.name}”? School and club meetings show up again on these days.`)) return;
    startTransition(async () => {
      const result = await deleteDayOffAction(schoolSlug, id).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      if (result.ok) onDone();
      else setProblem(result.message ?? CONNECTION_ERROR);
    });
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4.5 p-5 sm:p-6.5">
      <h2 id="hours-title" className={HEADING}>
        {dayOff ? "Change day off" : "Add a day off"}
      </h2>
      {(problem ?? message) ? <Notice tone="danger">{problem ?? message}</Notice> : null}
      <TextField idPrefix="off" name="name" label="Name" help="For example: Winter break. Students see it on their calendar." maxLength={60} defaultValue={dayOff?.name} error={errors.name} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField idPrefix="off" name="first_date" type="date" label="First day" defaultValue={dayOff?.from} error={errors.first_date} />
        <TextField
          idPrefix="off"
          name="last_date"
          type="date"
          label="Last day (optional)"
          help="Leave this empty for a single day."
          defaultValue={dayOff && dayOff.to !== dayOff.from ? dayOff.to : null}
          error={errors.last_date}
        />
      </div>
      <FormButtons pending={pending || deleting} onCancel={onDone}>
        {dayOff ? (
          <button type="button" disabled={pending || deleting} onClick={() => remove(dayOff.id)} className={buttonClass("danger", "md", "ml-auto")}>
            Delete
          </button>
        ) : null}
      </FormButtons>
    </form>
  );
}

function FormButtons({ pending, onCancel, children }: { pending: boolean; onCancel: () => void; children?: React.ReactNode }) {
  return (
    <div className="flex gap-2.5 pt-1">
      <button type="submit" disabled={pending} className={buttonClass("primary")}>
        {pending ? "Saving…" : "Save"}
      </button>
      <button type="button" onClick={onCancel} className={buttonClass("secondary")}>
        Cancel
      </button>
      {children}
    </div>
  );
}
