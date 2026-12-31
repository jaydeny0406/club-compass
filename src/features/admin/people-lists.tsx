"use client";
// The three lists of people. Every button asks first when it takes something away from someone.
import { Link } from "@/components/ui/link";
import { useRef, useState } from "react";
import { Pill } from "@/components/activity/badges";
import { TextField } from "@/components/forms/fields";
import { useFormAction } from "@/components/forms/use-form-action";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { ActionNotice } from "@/components/ui/action-notice";
import { EmailText } from "@/components/ui/email-text";
import { Notice } from "@/components/ui/notice";
import { Cell, Row, RowTitle, StackTable } from "@/components/ui/stack-table";
import { buttonClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/activities/format";
import { listWords } from "@/lib/activities/schedule";
import { InviteButton, type Sender } from "./message-buttons";
import { changeRoleAction, fixEmailAction, removeWaitingAction, setAccessAction } from "./people-actions";
import type { StaffMember, Student, WaitingTeacher } from "./queries";
import { useAdminAction } from "./use-admin-action";

const accessOffQuestion = (name: string) => `Turn off the access of ${name}? They can’t open Club Compass anymore, until you turn it back on.`;

function Person({ name, email, you }: { name: string; email: string; you?: boolean }) {
  return (
    <>
      <span className="block text-base font-semibold break-words">
        {name} {you ? <span className="font-normal text-ink-muted">(you)</span> : null}
      </span>
      {name === email ? null : (
        <span className="block text-sm text-ink-muted">
          <EmailText>{email}</EmailText>
        </span>
      )}
    </>
  );
}

function Clubs({ schoolSlug, clubs }: { schoolSlug: string; clubs: { id: string; name: string }[] }) {
  if (clubs.length === 0) return <span className="text-ink-muted">None</span>;
  return (
    <ul className="space-y-1">
      {clubs.map((club) => (
        <li key={club.id}>
          <Link href={`/s/${schoolSlug}/staff/activities/${club.id}/edit?step=1`} className="text-brand underline underline-offset-2">
            {club.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Teachers and administrators with an account. `alone`: clubs that nobody else can edit. */
export function StaffList({ schoolSlug, staff, myId }: { schoolSlug: string; staff: (StaffMember & { alone: string[] })[]; myId: string }) {
  const { pending, note, run } = useAdminAction();

  function changeRole({ userId, name, isAdmin }: StaffMember) {
    const question = isAdmin
      ? `Take away the admin access of ${name}? They can still edit their own clubs.`
      : `Make ${name} an administrator? They can change every club, see which students are interested, and manage who has access.`;
    if (window.confirm(question)) run(() => changeRoleAction(schoolSlug, userId, !isAdmin));
  }

  function setAccess({ userId, name, isActive, alone }: StaffMember & { alone: string[] }) {
    const warning = alone.length > 0 ? `\n\nNobody else can edit ${listWords(alone)}, so ${alone.length === 1 ? "that club needs" : "those clubs need"} another teacher.` : "";
    if (isActive && !window.confirm(accessOffQuestion(name) + warning)) return;
    run(() => setAccessAction(schoolSlug, userId, !isActive));
  }

  return (
    <div className="space-y-4">
      <ActionNotice note={note} />
      <StackTable caption="Teachers and administrators" columns={["Name", "Role", "Clubs", "Actions"]}>
        {staff.map((person) => (
          <Row key={person.userId}>
            <RowTitle>
              <Person name={person.name} email={person.email} you={person.userId === myId} />
            </RowTitle>
            <Cell label="Role">
              {person.isActive ? <Pill tone={person.isAdmin ? "info" : "neutral"}>{person.isAdmin ? "Admin" : "Staff"}</Pill> : <Pill tone="danger">No access</Pill>}
            </Cell>
            <Cell label="Clubs">
              <Clubs schoolSlug={schoolSlug} clubs={person.clubs} />
            </Cell>
            <Cell>
              {person.userId === myId ? null : (
                <div className="flex flex-wrap gap-2">
                  {person.isActive ? (
                    <button type="button" disabled={pending} onClick={() => changeRole(person)} className={buttonClass("secondary", "sm")}>
                      {person.isAdmin ? "Make staff" : "Make admin"} <span className="sr-only">: {person.name}</span>
                    </button>
                  ) : null}
                  <button type="button" disabled={pending} onClick={() => setAccess(person)} className={buttonClass(person.isActive ? "ghost" : "secondary", "sm")}>
                    Turn access {person.isActive ? "off" : "on"} <span className="sr-only">: {person.name}</span>
                  </button>
                </div>
              )}
            </Cell>
          </Row>
        ))}
      </StackTable>
    </div>
  );
}

/** Teachers who can edit their clubs as soon as they sign in for the first time. */
export function WaitingList({ sender, teachers }: { sender: Sender; teachers: WaitingTeacher[] }) {
  const { pending, note, setNote, run } = useAdminAction();
  const [fixing, setFixing] = useState<string | null>(null);
  const { schoolSlug, timeZone } = sender;

  function remove({ email, clubs }: WaitingTeacher) {
    if (window.confirm(`Remove ${email}? They won’t be able to edit ${listWords(clubs.map((c) => c.name))}.`)) run(() => removeWaitingAction(schoolSlug, email));
  }

  return (
    <div className="space-y-4">
      <ActionNotice note={note} />
      <StackTable caption="Teachers who haven’t signed in yet" columns={["School email", "Clubs", "Invitation", "Actions"]}>
        {teachers.map((teacher) => (
          <Row key={teacher.email}>
            <RowTitle>
              <span className="text-base font-semibold">
                <EmailText>{teacher.email}</EmailText>
              </span>
            </RowTitle>
            <Cell label="Clubs">
              <Clubs schoolSlug={schoolSlug} clubs={teacher.clubs} />
            </Cell>
            <Cell label="Invitation">{teacher.invitedAt ? `Invited ${formatDate(teacher.invitedAt, timeZone)}` : <span className="text-warning">Not invited yet</span>}</Cell>
            <Cell>
              <div className="flex flex-wrap gap-2">
                <InviteButton sender={sender} email={teacher.email} clubs={teacher.clubs.map((c) => c.name)} invited={teacher.invitedAt !== null} />
                <button type="button" disabled={pending} onClick={() => setFixing(teacher.email)} className={buttonClass("ghost", "sm")}>
                  Fix the address <span className="sr-only">{teacher.email}</span>
                </button>
                <button type="button" disabled={pending} onClick={() => remove(teacher)} className={buttonClass("ghost", "sm")}>
                  Remove <span className="sr-only">{teacher.email}</span>
                </button>
              </div>
            </Cell>
          </Row>
        ))}
      </StackTable>
      {fixing ? (
        <FixAddress
          schoolSlug={schoolSlug}
          email={fixing}
          onClose={(message) => {
            setFixing(null);
            if (message) setNote({ ok: true, message });
          }}
        />
      ) : null}
    </div>
  );
}

function FixAddress({ schoolSlug, email, onClose }: { schoolSlug: string; email: string; onClose: (message?: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { form, submit, pending, message } = useFormAction<{ ok: true; message: string }>(
    (answers) => fixEmailAction(schoolSlug, email, answers),
    (done) => onClose(done.message),
  );
  return (
    <Dialog ref={dialog} labelledBy="fix-title" onClose={() => onClose()} className="w-130">
      <form ref={form} onSubmit={submit} noValidate className="space-y-4.5 p-5 sm:p-6.5">
        <h2 id="fix-title" className="pr-10 text-[1.4375rem] leading-tight font-bold">
          Fix the address
        </h2>
        {message ? <Notice tone="danger">{message}</Notice> : null}
        <TextField idPrefix="fix" name="email" type="email" label="School email" help="It is fixed for all their clubs, and on the club pages." maxLength={254} defaultValue={email} />
        <div className="flex gap-2.5 pt-1">
          <button type="submit" disabled={pending} className={buttonClass("primary")}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={() => dialog.current?.close()} className={buttonClass("secondary")}>
            Cancel
          </button>
        </div>
      </form>
      <DialogClose dialog={dialog} />
    </Dialog>
  );
}

export function StudentList({ schoolSlug, students }: { schoolSlug: string; students: Student[] }) {
  const { pending, note, run } = useAdminAction();
  return (
    <div className="space-y-4">
      <ActionNotice note={note} />
      <StackTable caption="Students who have signed in" columns={["Name", "Access", "Actions"]}>
        {students.map(({ userId, name, email, isActive }) => (
          <Row key={userId}>
            <RowTitle>
              <Person name={name} email={email} />
            </RowTitle>
            <Cell label="Access">{isActive ? "On" : <Pill tone="danger">No access</Pill>}</Cell>
            <Cell>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (!isActive || window.confirm(accessOffQuestion(name))) run(() => setAccessAction(schoolSlug, userId, !isActive));
                }}
                className={buttonClass(isActive ? "ghost" : "secondary", "sm")}
              >
                Turn access {isActive ? "off" : "on"} <span className="sr-only">: {name}</span>
              </button>
            </Cell>
          </Row>
        ))}
      </StackTable>
    </div>
  );
}
