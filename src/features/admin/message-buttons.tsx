"use client";
// Buttons that open a finished email: an invitation, or a reminder to look at a club's page.
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { buttonClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/activities/format";
import { invitationMessage, reminderMessage, signInMessage } from "@/lib/admin/messages";
import { MessageDialog, type Draft } from "./message-dialog";
import { createInvitationAction, markInvitedAction } from "./people-actions";
import { useAdminAction } from "./use-admin-action";

/** The school, and the administrator who signs the email. */
export type Sender = { schoolSlug: string; school: string; timeZone: string; name: string };

const link = (path: string) => window.location.origin + path;

/** For one teacher who hasn't signed in yet. Their private link is made when the button is pressed. */
export function InviteButton({ sender, email, clubs, invited }: { sender: Sender; email: string; clubs: string[]; invited: boolean }) {
  const { pending, note, run } = useAdminAction();
  const [draft, setDraft] = useState<Draft | null>(null);
  const { schoolSlug, school, timeZone, name } = sender;

  function open() {
    run(
      () => createInvitationAction(schoolSlug, email),
      ({ path, expiresAt }) =>
        setDraft({
          title: "Invitation",
          recipients: { to: [email] },
          message: invitationMessage({ school, clubs, link: link(path), until: formatDate(expiresAt, timeZone), sender: name }),
        }),
    );
  }

  return (
    <>
      <button type="button" disabled={pending} onClick={open} className={buttonClass(invited ? "secondary" : "primary", "sm")}>
        <Icon name="mail" />
        {invited ? "Invite again" : "Invite"} <span className="sr-only">{email}</span>
      </button>
      {note ? (
        <p role="alert" className="w-full text-sm font-medium text-danger">
          {note.message}
        </p>
      ) : null}
      {draft ? <MessageDialog draft={draft} onUse={() => void markInvitedAction(schoolSlug, [email])} onClose={() => setDraft(null)} /> : null}
    </>
  );
}

/** One email to everyone who hasn't signed in yet. */
export function InviteAllButton({ sender, emails }: { sender: Sender; emails: string[] }) {
  const { schoolSlug, school, name } = sender;
  return (
    <MessageButton
      label={`Write to all ${emails.length}`}
      size="md"
      draft={() => ({
        title: "Write to everyone who hasn’t signed in yet",
        recipients: { to: [], bcc: emails },
        message: signInMessage({ school, link: link(`/s/${schoolSlug}/staff/activities`), sender: name }),
      })}
      onUse={() => void markInvitedAction(schoolSlug, emails)}
    />
  );
}

/** Asks the teachers of a club to check its page, or without `club` the teachers of all clubs nobody has checked. */
export function RemindButton({ sender, year, emails, club }: { sender: Sender; year: string; emails: string[]; club?: { id: string; name: string } }) {
  const activities = `/s/${sender.schoolSlug}/staff/activities`;
  return (
    <MessageButton
      label={club ? "Remind" : "Write to all teachers"}
      about={club?.name}
      size={club ? "sm" : "md"}
      draft={() => ({
        title: club ? `Remind the ${emails.length === 1 ? "teacher" : "teachers"} of ${club.name}` : "Remind the teachers of these clubs",
        recipients: club ? { to: emails } : { to: [], bcc: emails },
        message: reminderMessage({ club: club?.name ?? null, year, link: link(club ? `${activities}/${club.id}/edit` : activities), sender: sender.name }),
      })}
    />
  );
}

function MessageButton({ label, about, size, draft, onUse }: { label: string; about?: string; size: "sm" | "md"; draft: () => Draft; onUse?: () => void }) {
  const [open, setOpen] = useState<Draft | null>(null);
  return (
    <>
      <button type="button" onClick={() => setOpen(draft())} className={buttonClass("secondary", size)}>
        <Icon name="mail" />
        {label} {about ? <span className="sr-only">{about}</span> : null}
      </button>
      {open ? <MessageDialog draft={open} onUse={onUse} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
