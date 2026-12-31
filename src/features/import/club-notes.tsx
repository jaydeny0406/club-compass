"use client";
// The notes on a club's card: things the admin has to look at, each with the buttons that settle it.
import { Link } from "@/components/ui/link";
import { buttonClass } from "@/components/ui/styles";
import type { ClubView } from "@/lib/import/club-view";
import { NO_EDITOR_NOTICE, NOT_ON_PAGE_NOTICE, SIMILAR_NOTICE, type ImportNotice } from "@/lib/import/types";
import { AddTeacher } from "./club-teachers";
import { changeTeacherAction, choosePageAction, settleNoticesAction, type CheckResult } from "./check-actions";

type Run = (action: () => Promise<CheckResult>, onSuccess?: () => void) => void;
type Props = { schoolSlug: string; club: ClubView; pending: boolean; run: Run; editHref: (step: number) => string };

export function CheckNotes({ checks, ...props }: Props & { checks: ImportNotice[] }) {
  const { schoolSlug, club, pending, run } = props;
  if (checks.length === 0) return null;
  const plain = checks.filter(isPlain);
  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {checks.map((notice) => (
          <li key={notice.id} className="space-y-2 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-sm">
            <p className="font-medium text-warning-ink">{notice.text}</p>
            {notice.quote ? <Quote>{notice.quote}</Quote> : null}
            <Answer notice={notice} {...props} />
          </li>
        ))}
      </ul>
      {plain.length > 1 ? (
        <button type="button" disabled={pending} className={buttonClass("secondary", "sm")} onClick={() => run(() => settleNoticesAction(schoolSlug, club.id, plain.map((n) => n.id), true))}>
          All {plain.length} are fine <span className="sr-only">for {club.name}</span>
        </button>
      ) : null}
    </div>
  );
}

/** What agreeing means: the page is right as it is, or the document's answer stays off it. */
const agreeLabel = ({ text }: ImportNotice) => (/\bleft out\b|couldn't be (?:added|saved)/.test(text) ? "Leave it out" : "Looks right");

const teacherOf = (notice: ImportNotice) => (notice.id.startsWith("email:") ? Number(notice.id.slice("email:".length)) : null);
const isPlain = (notice: ImportNotice) => notice.id !== SIMILAR_NOTICE && notice.id !== NO_EDITOR_NOTICE && teacherOf(notice) === null;

export function Quote({ children }: { children: string }) {
  return (
    <blockquote className="border-l-4 border-ink/20 pl-3 text-ink">
      <span className="sr-only">The document says: </span>
      <span className="line-clamp-3">“{children}”</span>
    </blockquote>
  );
}

function Answer({ notice, schoolSlug, club, pending, run, editHref }: Props & { notice: ImportNotice }) {
  const settle = () => run(() => settleNoticesAction(schoolSlug, club.id, [notice.id], true));
  const button = (label: string, onClick: () => void, variant: "primary" | "secondary" = "secondary") => (
    <button type="button" disabled={pending} onClick={onClick} className={buttonClass(variant, "sm")}>
      {label}
      <span className="sr-only"> ({club.name})</span>
    </button>
  );

  if (notice.id === SIMILAR_NOTICE && notice.activityId) {
    const activityId = notice.activityId;
    return (
      <div className="flex flex-wrap gap-2">
        {button("Yes, it’s the same club", () => run(() => choosePageAction(schoolSlug, club.id, { activityId })))}
        {button("No, it’s a different club", settle)}
        <Link href={`/s/${schoolSlug}/staff/activities/${activityId}/preview`} target="_blank" className={buttonClass("ghost", "sm")}>
          See the page on the site <span className="sr-only">(opens in a new tab)</span>
        </Link>
      </div>
    );
  }

  const index = teacherOf(notice);
  const suggestion = index === null ? undefined : club.teachers[index]?.suggestion;
  if (index !== null && suggestion) {
    return (
      <div className="flex flex-wrap gap-2">
        {button(`Use ${suggestion}`, () => run(() => changeTeacherAction(schoolSlug, club.id, index, { email: suggestion })), "primary")}
        {button("Leave it out", settle)}
      </div>
    );
  }

  if (notice.id === NO_EDITOR_NOTICE) {
    return (
      <div className="space-y-3">
        <AddTeacher schoolSlug={schoolSlug} club={club} pending={pending} run={run} />
        {button("Leave it to the administrators", settle)}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {button(agreeLabel(notice), settle)}
      {club.mode === "NEW" ? (
        <Link href={editHref(notice.step)} className={buttonClass("ghost", "sm")}>
          Fix it<span className="sr-only"> ({club.name})</span>
        </Link>
      ) : (
        <span className="text-ink-muted">If it’s wrong, correct it on the club’s page after publishing.</span>
      )}
    </div>
  );
}

/** What the document says that pages have no place for, such as dues and travel. */
export function NotOnPage({ notices, clubName }: { notices: ImportNotice[]; clubName: string }) {
  const notice = notices.find((n) => n.id === NOT_ON_PAGE_NOTICE);
  if (!notice?.list?.length) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-brand">
        {notice.text} ({notice.list.length})<span className="sr-only"> for {clubName}</span>
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {notice.list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}

/** Things that were left out or changed. Safe to publish as they are. */
export function InfoNotes({ notices }: { notices: ImportNotice[] }) {
  if (notices.length === 0) return null;
  return (
    <div className="space-y-2 text-sm">
      <h4 className="font-semibold">Good to know</h4>
      <ul className="list-disc space-y-2 pl-5">
        {notices.map((notice) => (
          <li key={notice.id} className="space-y-1">
            <p>{notice.text}</p>
            {notice.quote ? <Quote>{notice.quote}</Quote> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
