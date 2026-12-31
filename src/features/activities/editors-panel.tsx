"use client";
// The teachers who can edit this page. Only administrators see it.
import { useId, useState } from "react";
import { ActionNotice } from "@/components/ui/action-notice";
import { EmailText } from "@/components/ui/email-text";
import { buttonClass, cardClass, inputClass } from "@/components/ui/styles";
import { InviteButton, type Sender } from "@/features/admin/message-buttons";
import { useAdminAction } from "@/features/admin/use-admin-action";
import { formatDate } from "@/lib/activities/format";
import { addEditorAction, removeEditorAction } from "./editor-actions";
import type { Editors } from "./queries";

export function EditorsPanel({ sender, club, editors }: { sender: Sender; club: { id: string; name: string }; editors: Editors }) {
  const id = useId();
  const { pending, note, run } = useAdminAction();
  const [email, setEmail] = useState("");
  const { schoolSlug, timeZone } = sender;
  const count = editors.staff.length + editors.waiting.length;
  const [open, setOpen] = useState(count === 0);

  const removeButton = (name: string, who: { userId: string } | { email: string }) => (
    <button
      type="button"
      disabled={pending}
      className={buttonClass("ghost", "sm")}
      onClick={() => {
        if (window.confirm(`Remove ${name}? They won’t be able to edit this page anymore.`)) run(() => removeEditorAction(schoolSlug, club.id, who));
      }}
    >
      Remove <span className="sr-only">{name}</span>
    </button>
  );

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className={`${cardClass} p-4 text-sm`}>
      <summary className="cursor-pointer font-semibold">Who can edit ({count})</summary>
      <div className="mt-3 space-y-4">
        {count === 0 ? <p className="text-warning">No teacher yet. Only administrators can edit this page.</p> : null}
        <ul className="space-y-3">
          {editors.staff.map((person) => (
            <li key={person.userId} className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <span className="block font-medium break-words">{person.name}</span>
                <span className="block text-ink-muted">
                  <EmailText>{person.email}</EmailText>
                </span>
                {person.hasAccess ? null : <span className="block font-medium text-warning">Access is turned off</span>}
              </span>
              {removeButton(person.name, { userId: person.userId })}
            </li>
          ))}
          {editors.waiting.map((person) => (
            <li key={person.email} className="space-y-1.5">
              <span className="block font-medium">
                <EmailText>{person.email}</EmailText>
              </span>
              <span className="block text-ink-muted">Hasn’t signed in yet{person.invitedAt ? `, invited ${formatDate(person.invitedAt, timeZone)}` : ""}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <InviteButton sender={sender} email={person.email} clubs={[club.name]} invited={person.invitedAt !== null} />
                {removeButton(person.email, { email: person.email })}
              </div>
            </li>
          ))}
        </ul>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => addEditorAction(schoolSlug, club.id, email),
              () => setEmail(""),
            );
          }}
        >
          <label htmlFor={id} className="block font-medium">
            Add a teacher by school email
          </label>
          <input id={id} type="email" autoComplete="off" list={`${id}-list`} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          <datalist id={`${id}-list`}>
            {editors.colleagues.map((c) => (
              <option key={c.email} value={c.email}>
                {c.name}
              </option>
            ))}
          </datalist>
          <button type="submit" disabled={pending || !email.trim()} className={buttonClass("secondary", "sm")}>
            {pending ? "Saving…" : "Add teacher"}
          </button>
        </form>
        <ActionNotice note={note} />
      </div>
    </details>
  );
}
