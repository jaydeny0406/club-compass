"use client";
// One club on the check screen: what students will see, what to look at, and what can be changed.
import { useId, useState } from "react";
import { Link } from "@/components/ui/link";
import clsx from "clsx";
import { CategoryChip, Pill } from "@/components/activity/badges";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass, inputClass } from "@/components/ui/styles";
import { labelFor, TEAM_FORMAT_OPTIONS, type TeamFormat } from "@/lib/activities/catalog";
import { hasAccess, hasEditor, openChecks, type ClubGroup, type ClubView } from "@/lib/import/club-view";
import { NOT_ON_PAGE_NOTICE } from "@/lib/import/types";
import { changeClubAction, choosePageAction, handOverClubsAction, publishClubsAction, skipClubsAction, type CheckResult, type ClubChange } from "./check-actions";
import { CheckNotes, InfoNotes, NotOnPage } from "./club-notes";
import { describeEditors, TeacherList } from "./club-teachers";
import { retryClubsAction } from "./reading-actions";
import { useCheckAction } from "./use-check-action";

export type Choices = { formats: { id: string; name: string }[]; categories: { id: string; name: string }[] };
type Props = { schoolSlug: string; importId: string; club: ClubView; group: ClubGroup; choices: Choices };
type Run = (action: () => Promise<CheckResult>, onSuccess?: () => void) => void;

export function ClubCard({ schoolSlug, importId, club, group, choices }: Props) {
  const headingId = useId();
  const { pending, result, run } = useCheckAction();
  const { page } = club;
  const staffHref = `/s/${schoolSlug}/staff/activities/${page?.id}`;
  const editHref = (step: number) => `${staffHref}/edit?step=${step}`;
  const isNew = club.mode === "NEW";
  const checks = openChecks(club);
  const editors = describeEditors(club.teachers.filter((t) => !hasAccess(t)));
  const action = (label: string, act: () => Promise<CheckResult>, variant: "primary" | "secondary" | "ghost" = "ghost") => (
    <button type="button" disabled={pending} onClick={() => run(act)} className={buttonClass(variant, "sm")}>
      {label}
      <span className="sr-only"> ({club.name})</span>
    </button>
  );

  return (
    <article id={`club-${club.id}`} aria-labelledby={headingId} aria-busy={pending} className={clsx(cardClass, "scroll-mt-4 space-y-3 p-4", pending && "opacity-70")}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <h3 id={headingId} tabIndex={-1} className="text-lg font-semibold break-words focus:outline-none">
            {club.name}
          </h3>
          {page && group !== "failed" ? (
            <p className="flex flex-wrap gap-2">
              {page.categoryName ? <CategoryChip name={page.categoryName} colorKey={page.colorKey ?? "other"} /> : null}
              <Pill>{page.typeName}</Pill>
              {page.teamFormat ? <Pill>{page.teamFormat === "BOTH" ? "Individual and team" : labelFor(TEAM_FORMAT_OPTIONS, page.teamFormat)}</Pill> : null}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1">
          {group === "failed" ? action("Try again", () => retryClubsAction(schoolSlug, importId, [club.id]), "primary") : null}
          {group === "skipped" ? action("Bring it back", () => skipClubsAction(schoolSlug, importId, [club.id], false), "secondary") : null}
          {page && group !== "failed" ? (
            <Link href={`${staffHref}/preview`} target="_blank" className={buttonClass("ghost", "sm")}>
              {isNew ? "Preview" : "See the page"}
              <span className="sr-only"> ({club.name}, opens in a new tab)</span>
            </Link>
          ) : null}
          {isNew && page && group !== "skipped" && group !== "failed" ? (
            <Link href={editHref(1)} className={buttonClass("ghost", "sm")}>
              Edit answers<span className="sr-only"> ({club.name})</span>
            </Link>
          ) : null}
          {group !== "skipped" ? action("Skip", () => skipClubsAction(schoolSlug, importId, [club.id], true)) : null}
        </div>
      </header>

      {club.problem ? <Notice tone="danger">{club.problem}</Notice> : null}
      {result && !result.ok ? <Notice tone="danger">{result.message}</Notice> : null}

      {page && !["failed", "skipped"].includes(group) ? (
        <>
          {isNew && page.summary ? <p className="line-clamp-2 text-sm">{page.summary}</p> : null}
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            <dt className="font-semibold">Meets</dt>
            <dd className="line-clamp-2">{page.schedule ?? "Not in the document"}</dd>
            {isNew || editors ? (
              <>
                <dt className="font-semibold">{isNew ? "Can edit" : "Gets access"}</dt>
                <dd>{editors ?? "No teacher yet"}</dd>
              </>
            ) : null}
          </dl>
          <NotOnPage notices={club.notices} clubName={club.name} />
          {club.missing.length > 0 && group !== "same" ? <Missing club={club} editHref={editHref} /> : null}
          <CheckNotes checks={checks} schoolSlug={schoolSlug} club={club} pending={pending} run={run} editHref={editHref} />
          {isNew ? null : <ExistingPage schoolSlug={schoolSlug} club={club} pending={pending} run={run} />}
          {(group === "incomplete" || group === "look") && hasEditor(club) ? (
            <div className="flex flex-wrap items-center gap-2">
              {action("Let the teacher finish it", () => handOverClubsAction(schoolSlug, importId, [club.id]), "secondary")}
              <span className="text-sm text-ink-muted">They find it as a draft under My Activities. Students can’t see it yet.</span>
            </div>
          ) : null}
          {group === "ready" || group === "existing" ? (
            <div className="flex flex-wrap items-center gap-2">
              {action("Publish only this one", () => publishClubsAction(schoolSlug, importId, [club.id]), "secondary")}
              <Details schoolSlug={schoolSlug} club={club} choices={choices} pending={pending} run={run} />
            </div>
          ) : (
            <Details schoolSlug={schoolSlug} club={club} choices={choices} pending={pending} run={run} />
          )}
        </>
      ) : null}
    </article>
  );
}

function Missing({ club, editHref }: { club: ClubView; editHref: (step: number) => string }) {
  return (
    <div className="space-y-1 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm">
      <p className="font-medium text-warning-ink">Every page needs these answers, and the document doesn’t have them:</p>
      <ul className="list-disc pl-5">
        {club.missing.map(({ label, step }) => (
          <li key={label}>
            <Link href={editHref(step)} className="font-semibold text-brand underline-offset-2 hover:underline">
              {label}
              <span className="sr-only"> ({club.name})</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The club is already on the site: what the document adds, and what it says differently. */
function ExistingPage({ schoolSlug, club, pending, run }: { schoolSlug: string; club: ClubView; pending: boolean; run: Run }) {
  const name = useId();
  const { comparison, page } = club;
  if (!comparison || !page) return null;
  const { adds, differs } = comparison;
  const replace = club.mode === "REPLACE";
  const choose = (value: boolean) => run(() => choosePageAction(schoolSlug, club.id, { activityId: page.id, replace: value }));
  const option = (value: boolean, title: string, text: string) => (
    <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
      <input type="radio" name={name} checked={replace === value} disabled={pending} onChange={() => choose(value)} className="mt-1 size-4 accent-[var(--color-brand)]" />
      <span>
        <span className="font-medium">{title}</span>
        <span className="block text-ink-muted">{text}</span>
      </span>
    </label>
  );
  return (
    <div className="space-y-3 text-sm">
      <fieldset className="space-y-2">
        <legend className="font-semibold">This club already has a page{club.name === page.name ? "" : ` (“${page.name}”)`}.</legend>
        {option(false, "Only fill in what’s blank", adds.length > 0 ? `Adds: ${adds.join(", ")}.` : "The document has nothing that is still blank on the page.")}
        {differs.length > 0 ? option(true, "Use the document’s answers instead", `Also replaces: ${differs.map((d) => d.label).join(", ")}.`) : null}
      </fieldset>
      {differs.length > 0 ? (
        <details>
          <summary className="cursor-pointer font-semibold text-brand">
            See what’s different ({differs.length})<span className="sr-only"> for {club.name}</span>
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left">
              <thead className="text-ink-muted">
                <tr>
                  <th scope="col" className="w-1/5 py-1 pr-4 font-semibold">Answer</th>
                  <th scope="col" className="w-2/5 py-1 pr-4 font-semibold">On the site now</th>
                  <th scope="col" className="w-2/5 py-1 font-semibold">In the document</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {differs.map((d) => (
                  <tr key={d.label} className="align-top">
                    <th scope="row" className="py-2 pr-4 font-medium">{d.label}</th>
                    <td className="py-2 pr-4">{d.site}</td>
                    <td className="py-2">{d.document}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
      <button type="button" disabled={pending} onClick={() => run(() => choosePageAction(schoolSlug, club.id, { activityId: null }))} className={buttonClass("ghost", "sm")}>
        It’s a different club: make a new page<span className="sr-only"> for {club.name}</span>
      </button>
    </div>
  );
}

function Details({ schoolSlug, club, choices, pending, run }: { schoolSlug: string; club: ClubView; choices: Choices; pending: boolean; run: Run }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const info = club.notices.filter((n) => n.level === "info" && n.id !== NOT_ON_PAGE_NOTICE);
  const isNew = club.mode === "NEW";
  const notes = info.length > 0 ? ` (${info.length} ${info.length === 1 ? "note" : "notes"})` : "";
  return (
    <div className={open ? "w-full space-y-4 border-t border-line pt-3" : undefined}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className={buttonClass("ghost", "sm")}>
        {open ? "Close" : `Change ${isNew ? "name, category or teachers" : "teachers"}${notes}`}
        <span className="sr-only"> ({club.name})</span>
      </button>
      {open ? (
        <div id={id} className="space-y-5">
          {isNew ? <PageChoices schoolSlug={schoolSlug} club={club} choices={choices} pending={pending} run={run} /> : null}
          <TeacherList schoolSlug={schoolSlug} club={club} pending={pending} run={run} />
          <InfoNotes notices={info} />
        </div>
      ) : null}
    </div>
  );
}

/** The document rarely says these, so they were chosen for it and may need another look. */
function PageChoices({ schoolSlug, club, choices, pending, run }: { schoolSlug: string; club: ClubView; choices: Choices; pending: boolean; run: Run }) {
  const id = useId();
  const [name, setName] = useState(club.name);
  if (!club.page) return null;
  const change = (value: ClubChange) => run(() => changeClubAction(schoolSlug, club.id, value));
  const select = (label: string, value: string, options: { id: string; name: string }[], onChange: (value: string) => void) => (
    <div className="space-y-1">
      <label htmlFor={`${id}-${label}`} className="block text-sm font-medium">
        {label}
      </label>
      <select id={`${id}-${label}`} value={value} disabled={pending} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1 space-y-1">
          <label htmlFor={`${id}-name`} className="block text-sm font-medium">
            Name
          </label>
          <input id={`${id}-name`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </div>
        <button type="button" disabled={pending || name.trim() === club.name} onClick={() => change({ name })} className={buttonClass("secondary")}>
          Save name
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {select("Format", club.page.typeId, choices.formats, (activity_type_id) => change({ activity_type_id }))}
        {select("Main category", club.page.categoryId ?? "", choices.categories, (primary_category_id) => change({ primary_category_id }))}
        {select(
          "Individual or team",
          club.page.teamFormat ?? "",
          [...(club.page.teamFormat ? [] : [{ id: "", name: "Choose one" }]), ...TEAM_FORMAT_OPTIONS.map((o) => ({ id: o.value, name: o.label }))],
          (value) => (value ? change({ team_format: value as TeamFormat }) : undefined),
        )}
      </div>
      <p className="text-sm text-ink-muted">The document doesn’t say these three, so they were chosen from the description.</p>
    </div>
  );
}
