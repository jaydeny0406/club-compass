"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChoiceGroup, TextField } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { clubButtonClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { GRADE_OPTIONS, NEW_MEMBER_OPTIONS } from "@/lib/validation/interest";
import { sendInterestAction, withdrawInterestAction, type InterestResult } from "./actions";
import type { InterestStart } from "./queries";

type Props = {
  schoolSlug: string;
  activityId: string;
  activityName: string;
  /** Null for teachers and administrators: they can look at the form, but not send it. */
  student: (InterestStart & { sentOn: string | null }) | null;
};

/** The form is drawn in the club's own color. */
const CLUB_COLORS = { "--color-brand": "var(--club)", "--color-brand-strong": "var(--club-deep)", "--color-brand-soft": "var(--club-tint)" } as React.CSSProperties;
const TEXT_BUTTON = "min-h-9 font-medium text-club-deep underline underline-offset-2 hover:no-underline disabled:opacity-60";

/** "I'm interested" on the club page: a button, its short form, and what the student already sent. */
export function InterestPanel({ schoolSlug, activityId, activityName, student }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const summary = useRef<HTMLDivElement>(null);
  // The form only exists while it is open, so it always starts with what was last sent.
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<Exclude<InterestResult, { ok: true }> | null>(null);
  const [justSent, setJustSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- marks the button interactive after hydration
  useEffect(() => setReady(true), []);
  const sent = student?.sent ?? null;

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  // Go to the first answer that needs fixing, and after sending to the confirmation.
  useEffect(() => {
    if (problem?.errors) form.current?.querySelector<HTMLElement>("input[aria-invalid], [aria-invalid] input")?.focus();
  }, [problem]);
  useEffect(() => {
    if (justSent && sent) summary.current?.focus();
  }, [justSent, sent]);

  function openForm() {
    setProblem(null);
    setOpen(true);
  }

  function run(action: () => Promise<InterestResult>, done: () => void) {
    startTransition(async () => {
      const result = await action().catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setProblem(result.ok ? null : result);
      if (result.ok) done();
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!student) return;
    const answers = new FormData(event.currentTarget);
    run(
      () => sendInterestAction(schoolSlug, activityId, answers),
      () => {
        dialog.current?.close();
        setJustSent(true);
      },
    );
  }

  function withdraw() {
    if (!window.confirm(`Tell ${activityName} that you’re no longer interested? Its teachers will see this and can take you off their email list.`)) return;
    run(
      () => withdrawInterestAction(schoolSlug, activityId),
      () => setJustSent(false),
    );
  }

  const errors = problem?.errors ?? {};
  return (
    <div className="space-y-2">
      {sent ? (
        <div ref={summary} tabIndex={-1} className="rounded-xl bg-club-tint px-3.5 py-3">
          <p className="flex items-center gap-2 text-base font-semibold">
            <Icon name="check" className="text-club" />
            You’re interested
          </p>
          <p className="text-ink-muted">Your details went to the club’s teachers on {student?.sentOn}. They can add you to the club’s email list.</p>
          <div className="mt-1 flex flex-wrap gap-x-4">
            <button type="button" onClick={openForm} disabled={pending} data-ready={ready ? "true" : undefined} className={TEXT_BUTTON}>
              Change my details
            </button>
            <button type="button" onClick={withdraw} disabled={pending} className={TEXT_BUTTON}>
              No longer interested
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={openForm} data-ready={ready ? "true" : undefined} className={clubButtonClass("filled")}>
          <Icon name="hand" />
          I’m interested
        </button>
      )}
      {problem?.message && !open ? <Notice tone="danger">{problem.message}</Notice> : null}

      {open ? (
        <dialog
          ref={dialog}
          onClose={() => setOpen(false)}
          aria-labelledby="interest-title"
          style={CLUB_COLORS}
          className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(34rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-surface text-base text-ink shadow-xl backdrop:bg-ink/55"
        >
          <form ref={form} onSubmit={submit} noValidate className="space-y-5 p-5 sm:p-6.5">
            <div className="space-y-2.5">
              <h2 id="interest-title" className="border-b-2 border-club pb-3 text-[1.4375rem] leading-tight font-semibold">
                I’m interested in {activityName}
              </h2>
              <p>Send your details to the club’s teachers, so they can add you to the club’s email list. This doesn’t make you a member yet.</p>
            </div>
            {problem?.message ? <Notice tone="danger">{problem.message}</Notice> : null}

            <TextField idPrefix="interest" name="name" label="Your name" maxLength={100} defaultValue={student?.name} error={errors.name} />
            <div className="space-y-1">
              <p className="font-medium">School email</p>
              <p className="flex min-h-11 items-center gap-2.5 rounded-lg border border-line bg-canvas px-3 py-2">
                <Icon name="lock" className="text-ink-muted" />
                <span className="min-w-0 break-all">{student?.email ?? "The email the student signed in with"}</span>
              </p>
              <p className="text-sm text-ink-muted">Always the email you signed in with.</p>
            </div>
            <ChoiceGroup idPrefix="interest" name="grade" type="radio" inline label="Grade" options={GRADE_OPTIONS} defaultValue={student?.grade ? String(student.grade) : null} error={errors.grade} />
            <ChoiceGroup
              idPrefix="interest"
              name="is_new"
              type="radio"
              label="Are you new to this club?"
              options={NEW_MEMBER_OPTIONS}
              defaultValue={sent ? (sent.isNew ? "yes" : "no") : null}
              error={errors.is_new}
            />
            <TextField idPrefix="interest" name="student_number" label="Student ID number" maxLength={20} defaultValue={student?.studentNumber} error={errors.student_number} />

            <p className="flex gap-2.5 rounded-xl bg-club-tint px-4 py-3 text-[0.9375rem]">
              <Icon name="lock" className="mt-1 text-club" />
              Only this club’s teachers and your school’s administrators can see these details. Other students can’t.
            </p>
            {student ? null : <Notice tone="info">This is what students fill in. Only students can send it.</Notice>}
            <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
              <button type="submit" disabled={pending || !student} className={clubButtonClass("filled")}>
                {pending ? "Sending…" : sent ? "Save changes" : "Send"}
              </button>
              <button type="button" onClick={() => dialog.current?.close()} className={clubButtonClass("outline")}>
                Cancel
              </button>
            </div>
          </form>
        </dialog>
      ) : null}
    </div>
  );
}
