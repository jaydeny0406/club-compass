"use client";
import { useRef, useState } from "react";
import { ChipField } from "@/components/forms/chip-fields";
import { TextField } from "@/components/forms/fields";
import { useFormAction } from "@/components/forms/use-form-action";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { oneYearLater, schoolYearName } from "@/lib/admin/school-year";
import { formatPlainDate } from "@/lib/dates/zoned";
import type { SchoolSettings } from "./queries";
import { changeSchoolYearAction, saveSettingsAction, startSchoolYearAction } from "./school-actions";

type Year = { label: string; startDate: string; endDate: string };
type Saved = { ok: true; message: string };

const HEADING = "pr-10 text-[1.4375rem] leading-tight font-bold";
const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

/** `isOver`: the last day of the current school year has passed, so the next one can start. */
export function SchoolYearEditor({ schoolSlug, year, isOver, clubs }: { schoolSlug: string; year: Year | null; isOver: boolean; clubs: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<"CHANGE" | "START" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const done = (saved: Saved) => {
    setMessage(saved.message);
    dialog.current?.close();
  };
  const show = (form: "CHANGE" | "START") => {
    setMessage(null);
    setOpen(form);
  };

  return (
    <>
      {message ? <Notice tone="success">{message}</Notice> : null}
      <section aria-labelledby="this-year" className={`${cardClass} p-5 sm:px-6`}>
        <h2 id="this-year" className="text-xl font-bold">
          {year ? `School year ${year.label}` : "Your school year"}
        </h2>
        {year ? (
          <>
            <dl className="mt-2 grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-1">
              <dt className="text-ink-muted">First day of school</dt>
              <dd>{formatPlainDate(year.startDate, true)}</dd>
              <dt className="text-ink-muted">Last day of school</dt>
              <dd>{formatPlainDate(year.endDate, true)}</dd>
            </dl>
            <button type="button" onClick={() => show("CHANGE")} className={buttonClass("secondary", "md", "mt-4")}>
              Change the dates
            </button>
          </>
        ) : (
          <div className="mt-3 space-y-3">
            <Notice tone="warning">There is no school year yet, so nobody can add a club.</Notice>
            <button type="button" onClick={() => show("START")} className={buttonClass("primary")}>
              Enter the school year
            </button>
          </div>
        )}
      </section>

      {year ? (
        <section aria-labelledby="next-year" className={`${cardClass} p-5 sm:px-6`}>
          <h2 id="next-year" className="text-xl font-bold">
            Next school year
          </h2>
          {isOver ? (
            <>
              <p className="text-ink-muted">The school year {year.label} is over. All club pages come along to the next one.</p>
              <button type="button" onClick={() => show("START")} className={buttonClass("primary", "md", "mt-4")}>
                Start the next school year
              </button>
            </>
          ) : (
            <p className="text-ink-muted">You can start it here after {formatPlainDate(year.endDate, true)}, the last day of this school year. All club pages come along then.</p>
          )}
        </section>
      ) : null}

      {open ? (
        <Dialog ref={dialog} labelledBy="year-heading" onClose={() => setOpen(null)} className="w-154">
          <YearForm schoolSlug={schoolSlug} year={year} starting={open === "START"} clubs={clubs} onDone={done} onCancel={() => dialog.current?.close()} />
          <DialogClose dialog={dialog} />
        </Dialog>
      ) : null}
    </>
  );
}

function YearForm({ schoolSlug, year, starting, clubs, onDone, onCancel }: { schoolSlug: string; year: Year | null; starting: boolean; clubs: number; onDone: (saved: Saved) => void; onCancel: () => void }) {
  const { form, submit, pending, message, errors } = useFormAction<Saved>((answers) => (starting ? startSchoolYearAction : changeSchoolYearAction)(schoolSlug, answers), onDone);
  const later = starting && year ? oneYearLater : (date: string) => date;
  const [first, setFirst] = useState(year ? later(year.startDate) : "");
  const [last, setLast] = useState(year ? later(year.endDate) : "");
  const isNext = starting && year !== null;
  const [sure, setSure] = useState(!isNext);
  const name = first && last > first ? schoolYearName(first, last) : null;

  return (
    <form ref={form} onSubmit={submit} noValidate className="space-y-4.5 p-5 sm:p-6.5">
      <h2 id="year-heading" className={HEADING}>
        {isNext ? "Start the next school year" : starting ? "Enter the school year" : "Change the dates"}
      </h2>
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField idPrefix="year" name="first_day" type="date" label="First day of school" defaultValue={first} onChange={setFirst} error={errors.first_day} />
        <TextField idPrefix="year" name="last_day" type="date" label="Last day of school" defaultValue={last} onChange={setLast} error={errors.last_day} />
      </div>
      {isNext ? (
        <>
          <p className="text-sm text-ink-muted">These dates are only a guess. Please check them.</p>
          <Notice tone="warning" title="What happens when you start it">
            <ul className="list-disc space-y-1 pl-4.5">
              <li>
                {clubs === 1 ? "The club page comes" : `All ${clubs} club pages come`} along. Until a teacher has checked a page, students see “Not checked yet{name ? ` for ${name}` : ""}” on it.
              </li>
              <li>Events with a date, such as competitions, and the names of student leaders don’t come along.</li>
              <li>The names, grades and student IDs from “I’m interested” are deleted for good. So are the old events on students’ calendars.</li>
              <li>You can’t go back to {year.label}.</li>
            </ul>
          </Notice>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 font-medium">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.currentTarget.checked)} className="size-4.5 accent-[var(--color-brand)]" />
            Yes, start the new school year
          </label>
        </>
      ) : null}
      <div className="flex gap-2.5 pt-1">
        <button type="submit" disabled={pending || !sure} className={buttonClass("primary")}>
          {pending ? "Saving…" : isNext ? `Start ${name ?? "it"}` : "Save"}
        </button>
        <button type="button" onClick={onCancel} className={buttonClass("secondary")}>
          Cancel
        </button>
      </div>
    </form>
  );
}

const domains = (list: string[]) => (list.length > 0 ? list.map((d) => `@${d}`).join(", ") : "nobody");

export function SettingsForm({ schoolSlug, settings }: { schoolSlug: string; settings: SchoolSettings }) {
  const [saved, setSaved] = useState(false);
  const { form, submit, pending, message, errors } = useFormAction<Saved>(
    (answers) => {
      setSaved(false);
      return saveSettingsAction(schoolSlug, answers);
    },
    () => setSaved(true),
  );
  return (
    <section aria-labelledby="settings" className={`${cardClass} p-5 sm:px-6`}>
      <h2 id="settings" className="text-xl font-bold">
        Settings
      </h2>
      <form ref={form} onSubmit={submit} noValidate className="mt-3 space-y-4.5">
        <TextField idPrefix="school" name="name" label="Name of the school" maxLength={120} defaultValue={settings.name} error={errors.name} />
        <ChipField idPrefix="school" name="staff_add" label="Can teachers add clubs themselves?" options={YES_NO} defaultValue={settings.staffAdd ? "yes" : "no"} />
        <ChipField idPrefix="school" name="review" label="Does an administrator check a club before students see it?" options={YES_NO} defaultValue={settings.review ? "yes" : "no"} />
        {message ? <Notice tone="danger">{message}</Notice> : null}
        {saved ? <Notice tone="success">Saved.</Notice> : null}
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {pending ? "Saving…" : "Save"}
        </button>
      </form>
      <dl className="mt-6 space-y-1 border-t border-line pt-4 text-[0.9375rem] text-ink-muted">
        <div className="flex flex-wrap gap-x-2">
          <dt>Teachers sign in with:</dt>
          <dd className="break-all">{domains(settings.staffDomains)}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt>Students sign in with:</dt>
          <dd className="break-all">{domains(settings.studentDomains)}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt>Time zone:</dt>
          <dd>{settings.timezone.replaceAll("_", " ")}</dd>
        </div>
      </dl>
      <p className="mt-2 text-sm text-ink-muted">These three can only be changed by whoever runs the site.</p>
    </section>
  );
}
