"use client";
// Who gets to edit a club's page once it is published.
import { useId, useState } from "react";
import { buttonClass, inputClass } from "@/components/ui/styles";
import { hasAccess, type ClubView, type TeacherView } from "@/lib/import/club-view";
import { addTeacherAction, changeTeacherAction, type CheckResult } from "./check-actions";

type Run = (action: () => Promise<CheckResult>, onSuccess?: () => void) => void;
type Props = { schoolSlug: string; club: ClubView; pending: boolean; run: Run };

const ACCESS: Record<TeacherView["access"], string> = {
  editor: "can edit this page already",
  waiting: "already set up, gets access when they first sign in",
  account: "gets access when you publish",
  "first-sign-in": "gets access when they first sign in",
  off: "their access is turned off. Turn it back on under People, or untick them here",
};

const nameOf = (t: TeacherView) => t.name || t.email || "Teacher";

/** One line for the card: "Ms. Patel, Mr. Lee". */
export function describeEditors(teachers: TeacherView[]): string | null {
  const names = teachers.filter((t) => t.include && t.email && t.access !== "off").map(nameOf);
  return names.length > 0 ? names.join(", ") : null;
}

export function TeacherList({ schoolSlug, club, pending, run }: Props) {
  const [adding, setAdding] = useState(false);
  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">Who can edit this page?</legend>
      {club.teachers.length === 0 ? <p className="text-sm text-ink-muted">The document doesn’t name a teacher.</p> : null}
      <ul className="space-y-2">
        {club.teachers.map((teacher, index) => {
          const isEditor = hasAccess(teacher);
          return (
            <li key={`${index}-${teacher.email}`} className="space-y-2">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={teacher.include || isEditor}
                  disabled={pending || isEditor || !teacher.isStaff}
                  onChange={(e) => {
                    const include = e.target.checked;
                    run(() => changeTeacherAction(schoolSlug, club.id, index, { include }));
                  }}
                  className="mt-1 size-4 accent-[var(--color-brand)]"
                />
                <span className="min-w-0">
                  <span className="font-medium">{nameOf(teacher)}</span>
                  {teacher.title ? `, ${teacher.title}` : ""}
                  <span className="block text-sm break-words text-ink-muted">
                    {teacher.email && teacher.name ? `${teacher.email}: ` : ""}
                    {!teacher.email ? "no email in the document" : !teacher.isStaff ? "not a school staff address, so no access" : teacher.include || isEditor ? ACCESS[teacher.access] : "no access"}
                  </span>
                </span>
              </label>
              {!teacher.isStaff ? <CorrectEmail schoolSlug={schoolSlug} club={club} teacher={teacher} index={index} pending={pending} run={run} /> : null}
            </li>
          );
        })}
      </ul>
      {adding ? (
        <AddTeacher schoolSlug={schoolSlug} club={club} pending={pending} run={run} onDone={() => setAdding(false)} />
      ) : (
        <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setAdding(true)}>
          + Add a teacher
        </button>
      )}
    </fieldset>
  );
}

function CorrectEmail({ schoolSlug, club, teacher, index, pending, run }: Props & { teacher: TeacherView; index: number }) {
  const id = useId();
  const [email, setEmail] = useState(teacher.suggestion ?? "");
  return (
    <div className="flex flex-wrap items-end gap-2 pl-6">
      <div className="min-w-56 flex-1 space-y-1">
        <label htmlFor={id} className="block text-sm font-medium">
          School email for {nameOf(teacher)}
        </label>
        <input id={id} type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </div>
      <button type="button" disabled={pending || !email.trim()} className={buttonClass("secondary")} onClick={() => run(() => changeTeacherAction(schoolSlug, club.id, index, { email }))}>
        Save
      </button>
    </div>
  );
}

export function AddTeacher({ schoolSlug, club, pending, run, onDone }: Props & { onDone?: () => void }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  return (
    <div className="grid gap-3 rounded-lg border border-line bg-surface p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="space-y-1">
        <label htmlFor={`${id}-email`} className="block text-sm font-medium">
          Teacher’s school email
        </label>
        <input id={`${id}-email`} type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-name`} className="block text-sm font-medium">
          Name, to list them on the page (optional)
        </label>
        <input id={`${id}-name`} autoComplete="off" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
      </div>
      <button
        type="button"
        disabled={pending || !email.trim()}
        className={buttonClass("primary")}
        onClick={() =>
          run(
            () => addTeacherAction(schoolSlug, club.id, { name, email }),
            () => {
              setEmail("");
              setName("");
              onDone?.();
            },
          )
        }
      >
        Add<span className="sr-only"> teacher to {club.name}</span>
      </button>
    </div>
  );
}
