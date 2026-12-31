"use client";
import { useState, useTransition } from "react";
import { Pill } from "@/components/activity/badges";
import { EmailText } from "@/components/ui/email-text";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { Cell, Row, RowTitle, StackTable } from "@/components/ui/stack-table";
import { buttonClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { toCsv } from "@/lib/csv";
import { markAddedAction } from "./actions";
import type { InterestedStudent } from "./queries";

/** The dates are already written out in the school's timezone. */
export type ListedStudent = InterestedStudent & { interestedOn: string; added: boolean };

type Props = { schoolSlug: string; activityId: string; fileName: string; students: ListedStudent[] };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const memberLabel = (s: ListedStudent) => (s.isNew ? "New" : "Returning");

/** The students who are interested, with everything a teacher needs to add them to an email list. */
export function InterestedList({ schoolSlug, activityId, fileName, students }: Props) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const toAdd = students.filter((s) => !s.added);

  async function copyEmails(list: ListedStudent[]) {
    try {
      await navigator.clipboard.writeText(list.map((s) => s.email).join(", "));
      setMessage({ ok: true, text: `Copied ${count(list.length, "email", "emails")}. Paste ${list.length === 1 ? "it" : "them"} into your email list.` });
    } catch {
      setMessage({ ok: false, text: "Your browser didn’t allow copying. Select the emails in the table instead." });
    }
  }

  function markAdded() {
    // Newest first, so the first one is the last sign-up on this screen.
    const newest = toAdd[0]!.interestedAt;
    startTransition(async () => {
      const result = await markAddedAction(schoolSlug, activityId, newest).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      setMessage(result.ok ? { ok: true, text: "Marked as added." } : { ok: false, text: result.message ?? CONNECTION_ERROR });
    });
  }

  function download() {
    const rows = students.map((s) => [s.name, s.email, String(s.grade ?? ""), memberLabel(s), s.studentNumber ?? "", s.interestedOn, s.added ? "Added" : "Not added yet"]);
    const file = new Blob([toCsv([["Name", "School email", "Grade", "New or returning", "Student ID", "Signed up", "Email list"], ...rows])], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="space-y-4">
      {toAdd.length > 0 ? (
        <section aria-labelledby="to-add" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/20 bg-brand-soft px-5 py-4">
          <div>
            <h2 id="to-add" className="text-lg font-semibold">
              {count(toAdd.length, "student", "students")} to add to your email list
            </h2>
            <p className="text-ink-muted">Copy the emails, paste them into your own list, then mark them as added.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => copyEmails(toAdd)} className={buttonClass("primary")}>
              <Icon name="copy" />
              Copy {count(toAdd.length, "email", "emails")}
            </button>
            <button type="button" onClick={markAdded} disabled={pending} className={buttonClass("secondary")}>
              <Icon name="check" />
              {pending ? "Saving…" : "Mark as added"}
            </button>
          </div>
        </section>
      ) : null}
      {message ? <Notice tone={message.ok ? "success" : "danger"}>{message.text}</Notice> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          Interested <span className="text-base font-medium text-ink-muted">({students.length})</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => copyEmails(students)} className={buttonClass("secondary", "sm")}>
            <Icon name="copy" />
            Copy all emails
          </button>
          <button type="button" onClick={download} className={buttonClass("secondary", "sm")}>
            <Icon name="download" />
            Download spreadsheet
          </button>
        </div>
      </div>
      <StackTable caption="Students who are interested, newest first" columns={["Name", "School email", "Grade", "New or returning", "Student ID", "Signed up", "Email list"]}>
        {students.map((s) => (
          <Row key={s.id}>
            <RowTitle>
              <span className="text-base font-semibold break-words md:text-[0.9375rem]">{s.name}</span>
            </RowTitle>
            <Cell label="School email">
              <a href={`mailto:${s.email}`} className="-my-0.5 inline-block py-0.5 text-brand underline underline-offset-2 md:whitespace-nowrap">
                <EmailText>{s.email}</EmailText>
              </a>
            </Cell>
            <Cell label="Grade">{s.grade}</Cell>
            <Cell label="New or returning">{memberLabel(s)}</Cell>
            <Cell label="Student ID">
              <span className="tabular-nums">{s.studentNumber}</span>
            </Cell>
            <Cell label="Signed up">
              <span className="whitespace-nowrap">{s.interestedOn}</span>
            </Cell>
            <Cell label="Email list">
              <span className="whitespace-nowrap">{s.added ? <Pill tone="success">Added</Pill> : <Pill tone="warning">Not added yet</Pill>}</span>
            </Cell>
          </Row>
        ))}
      </StackTable>
    </div>
  );
}
