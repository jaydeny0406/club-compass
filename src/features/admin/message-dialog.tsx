"use client";
// An email the site has written, ready to open in the administrator's own mailbox.
import { useRef, useState } from "react";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { gmailLink, mailtoLink, type Message, type Recipients } from "@/lib/admin/messages";

export type Draft = { title: string; recipients: Recipients; message: Message };

/** `onUse` runs when the email was opened or copied. Nobody can tell whether it was really sent. */
export function MessageDialog({ draft, onUse, onClose }: { draft: Draft; onUse?: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState<{ ok: boolean; text: string } | null>(null);
  const { title, recipients, message } = draft;
  const bcc = recipients.bcc ?? [];
  const everyone = [...recipients.to, ...bcc];
  const gmail = gmailLink(recipients, message);
  const mailto = mailtoLink(recipients, message);

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied({ ok: true, text: `Copied the ${what}.` });
      onUse?.();
    } catch {
      setCopied({ ok: false, text: "Your browser didn’t allow copying. Select the text instead." });
    }
  }

  return (
    <Dialog ref={dialog} labelledBy="message-title" startAtTop onClose={onClose} closeOutside className="w-154">
      <div className="space-y-4 p-5 sm:p-6.5">
        <h2 id="message-title" tabIndex={-1} className="pr-10 text-[1.4375rem] leading-tight font-bold break-words outline-none">
          {title}
        </h2>
        <p className="text-ink-muted">
          {gmail
            ? "This opens the finished email in your own mailbox. Look it over there, then press Send."
            : "This email has too many addresses for one click. Start a new email yourself, and copy the addresses and the message into it."}
        </p>
        <dl className="overflow-hidden rounded-xl border border-line text-[0.9375rem]">
          {recipients.to.length > 0 ? <Line term="To">{recipients.to.join(", ")}</Line> : null}
          {bcc.length > 0 ? (
            <Line term="Bcc">
              <span className="block max-h-24 overflow-y-auto">{bcc.join(", ")}</span>
              <span className="text-sm text-ink-muted">Nobody sees the others’ addresses.</span>
            </Line>
          ) : null}
          <Line term="Subject">{message.subject}</Line>
          <div className="px-4 py-3">
            <dt className="sr-only">Message</dt>
            <dd className="break-words whitespace-pre-line">{message.body}</dd>
          </div>
        </dl>
        {copied ? <Notice tone={copied.ok ? "success" : "danger"}>{copied.text}</Notice> : null}
        <div className="flex flex-wrap gap-2.5">
          {gmail ? (
            <a href={gmail} target="_blank" rel="noreferrer" onClick={onUse} className={buttonClass("primary")}>
              <Icon name="mail" />
              Open in Gmail
              <span className="sr-only"> (new tab)</span>
            </a>
          ) : null}
          {mailto ? (
            <a href={mailto} onClick={onUse} className={buttonClass("secondary")}>
              Open in my email app
            </a>
          ) : null}
          <div className="flex flex-wrap gap-2.5">
            {everyone.length > 1 ? (
              <button type="button" onClick={() => copy(everyone.join(", "), "addresses")} className={buttonClass(gmail ? "ghost" : "primary")}>
                <Icon name="copy" />
                Copy addresses
              </button>
            ) : null}
            <button type="button" onClick={() => copy(message.body, "message")} className={buttonClass(gmail ? "ghost" : "primary")}>
              <Icon name="copy" />
              Copy message
            </button>
          </div>
        </div>
      </div>
      <DialogClose dialog={dialog} />
    </Dialog>
  );
}

function Line({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2 border-b border-line bg-canvas px-4 py-2.5">
      <dt className="text-ink-muted">{term}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}
