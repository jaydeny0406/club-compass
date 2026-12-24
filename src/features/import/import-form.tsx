"use client";
// Choosing the document. It is opened and cleaned up here, in the admin's own browser: the file
// itself is never uploaded, and the admin sees what was taken out before anything is sent.
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { RequiredTag } from "@/components/forms/required-tag";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass, inputClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { ACCEPTED_FILES, DocumentProblem, readDocument, type OpenedDocument } from "@/lib/import/read-document";
import { redact, type Redaction, type SchoolDomains } from "@/lib/import/redact";
import { joinParts } from "@/lib/import/text-lines";
import { MAX_TEXT_LENGTH } from "@/lib/import/types";
import { isPracticeText } from "./practice-marker";
import { startImportAction } from "./reading-actions";

type Props = {
  schoolSlug: string;
  domains: SchoolDomains;
  /** The made-up practice directory can be read without an AI account on this computer. */
  practiceMode: boolean;
};

type Chosen = OpenedDocument & { use: boolean[] };

const UNREADABLE = "This file couldn’t be opened. Try saving it as a PDF or a Word file, and upload that.";
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export function ImportForm({ schoolSlug, domains, practiceMode }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [aiAllowed, setAiAllowed] = useState(false);
  const latest = useRef(0);

  const original = useMemo(() => {
    if (pasting) return pasted;
    return chosen ? joinParts(chosen.parts.filter((_, i) => chosen.use[i])) : "";
  }, [pasting, pasted, chosen]);
  const redaction = useMemo(() => redact(original, domains), [original, domains]);
  const isPractice = practiceMode && isPracticeText(redaction.text);
  const hasText = redaction.text.trim().length > 0;
  const tooLong = redaction.text.length > MAX_TEXT_LENGTH;

  async function open(file: File | undefined) {
    if (!file) return;
    latest.current += 1;
    const turn = latest.current;
    setProblem(null);
    setChosen(null);
    setOpening(file.name);
    try {
      const opened = await readDocument(file);
      if (turn !== latest.current) return; // another file was chosen in the meantime
      setChosen({ ...opened, use: opened.parts.map((p) => !p.hidden && p.lines.length > 0) });
    } catch (error) {
      if (turn !== latest.current) return;
      setProblem(error instanceof DocumentProblem ? error.message : UNREADABLE);
    }
    setOpening(null);
  }

  function start(event: React.SyntheticEvent) {
    event.preventDefault();
    if (!isPractice && !aiAllowed) {
      setProblem("Tick the box to confirm that your school allows this document to be read by an AI service.");
      return;
    }
    setProblem(null);
    startTransition(async () => {
      const result = await startImportAction(schoolSlug, {
        fileName: pasting ? "Pasted text" : (chosen?.fileName ?? "Document"),
        fileKind: pasting ? "TEXT" : (chosen?.kind ?? "TEXT"),
        text: redaction.text,
        aiAllowed,
      }).catch(() => ({ ok: false as const, message: CONNECTION_ERROR }));
      if (result.ok) router.push(`/s/${schoolSlug}/admin/import/${result.importId}`);
      else setProblem(result.message);
    });
  }

  return (
    <form onSubmit={start} className={clsx(cardClass, "space-y-6 p-4 sm:p-6")}>
      <section aria-labelledby="choose-document" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="choose-document" className="text-lg font-semibold">
            1. Choose the document
          </h2>
          <button
            type="button"
            className={buttonClass("ghost", "sm")}
            onClick={() => {
              setPasting(!pasting);
              setProblem(null);
            }}
          >
            {pasting ? "Upload a file instead" : "Paste the text instead"}
          </button>
        </div>
        {pasting ? (
          <div className="space-y-1">
            <label htmlFor="pasted-text" className="block font-medium">
              Paste the text about your clubs
            </label>
            <textarea id="pasted-text" rows={10} value={pasted} onChange={(e) => setPasted(e.target.value)} className={inputClass} />
          </div>
        ) : (
          <FilePicker opening={opening} fileName={chosen?.fileName ?? null} onChoose={open} />
        )}
        {!pasting && chosen ? <Tabs chosen={chosen} onChange={(use) => setChosen({ ...chosen, use })} /> : null}
        {hasText ? <WhatWasRead redaction={redaction} pages={!pasting && chosen?.kind === "PDF" ? chosen.parts.length : null} /> : null}
        {tooLong ? <Notice tone="warning">This document is too long to read at once. Split it into two files and import them one after the other.</Notice> : null}
      </section>

      {hasText && !tooLong ? (
        <section aria-labelledby="confirm-document" className="space-y-3 border-t border-line pt-6">
          <h2 id="confirm-document" className="text-lg font-semibold">
            2. Read it
          </h2>
          {isPractice ? (
            <Notice tone="info">This is the made-up practice directory. It is read with saved answers, so nothing is sent to the AI service.</Notice>
          ) : (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-4 py-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input
                type="checkbox"
                checked={aiAllowed}
                onChange={(e) => setAiAllowed(e.target.checked)}
                aria-describedby="ai-explanation"
                className="mt-1 size-4 accent-[var(--color-brand)]"
              />
              <span className="space-y-1">
                <span className="block font-medium">
                  My school allows this document to be read by an AI service
                  <RequiredTag>Required</RequiredTag>
                </span>
                <span id="ai-explanation" className="block text-sm text-ink-muted">
                  The text is sent to Claude, an AI service made by Anthropic. Anthropic keeps it for up to 30 days and doesn’t train AI on it. Student emails are taken
                  out first, but names in the document are sent. If you aren’t sure this is allowed, ask your district first.
                </span>
              </span>
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={pending} className={buttonClass("primary")}>
              {pending ? "Starting…" : "Read this document"}
            </button>
            <p className="text-sm text-ink-muted">Students won’t see anything until you publish it.</p>
          </div>
        </section>
      ) : null}
      {problem ? <Notice tone="danger">{problem}</Notice> : null}
    </form>
  );
}

function FilePicker({ opening, fileName, onChoose }: { opening: string | null; fileName: string | null; onChoose: (file: File | undefined) => void }) {
  const [dragging, setDragging] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        onChoose(e.dataTransfer.files[0]);
      }}
      className={clsx(
        "flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-8 text-center focus-within:border-brand hover:border-brand",
        dragging ? "border-brand bg-brand-soft" : "border-line bg-canvas",
      )}
    >
      {fileName ? <span className="font-semibold break-all">{fileName}</span> : null}
      <span className={buttonClass("secondary")}>{fileName ? "Choose a different file" : "Choose a file"}</span>
      <span className="text-sm text-ink-muted" role={opening ? "status" : undefined}>
        {opening ? `Opening ${opening}…` : "or drag it here. PDF, Word, Excel, CSV or text, up to 20 MB."}
      </span>
      <input
        type="file"
        accept={ACCEPTED_FILES}
        className="sr-only"
        onChange={(e) => {
          onChoose(e.target.files?.[0]);
          e.target.value = ""; // so the same file can be chosen again after it was changed
        }}
      />
    </label>
  );
}

/** A spreadsheet can have tabs that aren't about clubs. */
function Tabs({ chosen, onChange }: { chosen: Chosen; onChange: (use: boolean[]) => void }) {
  if (chosen.kind !== "SPREADSHEET" || chosen.parts.filter((p) => p.lines.length > 0).length < 2) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="font-medium">Which tabs are about clubs?</legend>
      <div className="flex flex-wrap gap-2">
        {chosen.parts.map((part, i) =>
          part.lines.length === 0 ? null : (
            <label key={part.label} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input
                type="checkbox"
                checked={chosen.use[i] ?? false}
                onChange={(e) => onChange(chosen.use.map((u, n) => (n === i ? e.target.checked : u)))}
                className="size-4 accent-[var(--color-brand)]"
              />
              {part.label.replace(/^Tab: /, "")}
              {part.hidden ? <span className="text-sm text-ink-muted">(hidden in the file)</span> : null}
            </label>
          ),
        )}
      </div>
    </fieldset>
  );
}

function WhatWasRead({ redaction, pages }: { redaction: Redaction; pages: number | null }) {
  const [open, setOpen] = useState(false);
  const words = redaction.text.split(/\s+/).filter(Boolean).length;
  const takenOut = [
    redaction.studentEmails > 0 ? count(redaction.studentEmails, "student email") : null,
    redaction.personalEmails > 0 ? count(redaction.personalEmails, "personal email") : null,
    redaction.phones > 0 ? count(redaction.phones, "phone number") : null,
  ].filter((part) => part !== null);
  return (
    <div className="space-y-2 text-sm">
      <p role="status">
        Found {pages ? `${count(pages, "page")} with ` : ""}
        {count(words, "word")}.{" "}
        {takenOut.length > 0 ? <strong>Taken out before anything is sent: {takenOut.join(", ")}.</strong> : "There were no student emails or phone numbers to take out."}
      </p>
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer font-semibold text-brand">See the text that will be read</summary>
        {open ? <pre className="mt-2 max-h-96 overflow-auto rounded-lg border border-line bg-canvas p-3 font-sans text-xs whitespace-pre-wrap">{redaction.text}</pre> : null}
      </details>
    </div>
  );
}
