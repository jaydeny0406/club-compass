import clsx from "clsx";
import { ClubBox } from "./club-card";
import { RichText } from "./rich-text";
import { Icon, type IconName } from "@/components/ui/icon";
import { clubButtonClass } from "@/components/ui/styles";
import { JOIN_TYPE_OPTIONS, labelFor } from "@/lib/activities/catalog";
import { joinInputFor } from "@/lib/activities/join-input";
import { canJoinInOctober, computeJoinStatus, type JoinInput, type JoinState, type OctoberAnswer } from "@/lib/activities/join-status";
import { parsePeople } from "@/lib/activities/people";
import type { ActivityRecord } from "@/lib/activities/records";
import { formatPlainDate } from "@/lib/dates/zoned";

const LOOK: Record<JoinState, { icon: IconName; top: string; circle: string }> = {
  OPEN_NOW: { icon: "check", top: "bg-success-soft text-green-900", circle: "bg-success" },
  ROLLING: { icon: "check", top: "bg-success-soft text-green-900", circle: "bg-success" },
  UPCOMING: { icon: "clock", top: "bg-brand-soft text-brand-strong", circle: "bg-brand" },
  CLOSED: { icon: "close", top: "bg-danger-soft text-red-800", circle: "bg-danger" },
  CHECK: { icon: "question", top: "bg-warning-soft text-yellow-900", circle: "bg-warning" },
};

const OCTOBER: Record<OctoberAnswer["answer"], string | null> = { YES: "Yes", NO: "No", MAYBE: "Maybe", UNKNOWN: null };

/** "Join in October?", the question students asked most: "No", or "Until Oct 9". */
function octoberAnswer(input: JoinInput): string | null {
  const answer = canJoinInOctober(input);
  if (!answer) return null;
  const lastDay = input.signupDeadline;
  const endsInOctober = answer.answer === "YES" && lastDay?.slice(5, 7) === "10" && input.joinAnyTime !== "YES";
  return endsInOctober ? `Until ${formatPlainDate(lastDay!)}` : OCTOBER[answer.answer];
}

type Props = {
  record: ActivityRecord;
  timeZone: string;
  today: string;
  /** The "I'm interested" button, or what the student already sent. */
  interest?: React.ReactNode;
  className?: string;
};

export function JoinCard({ record, timeZone, today, interest, className }: Props) {
  const { profile } = record;
  const input = joinInputFor(record, timeZone);
  const { state, label, detail } = computeJoinStatus(input, today);
  const look = LOOK[state];
  const method = profile.join_type === "OTHER" && profile.join_type_other ? profile.join_type_other : labelFor(JOIN_TYPE_OPTIONS, profile.join_type);
  const deadline = input.signupDeadline;
  const facts = [
    ["How to join", method],
    ["Sign-up deadline", deadline ? formatPlainDate(deadline, true) : null],
    ["Join in October?", state === "ROLLING" ? null : octoberAnswer(input)],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  // One more sentence, unless the deadline above or the club's own note already says it.
  const note = profile.join_window_note;
  const hasDates = Boolean(deadline) || input.deadlines.some((d) => d.status !== "CANCELLED");
  const saidAbove = state === "ROLLING" || (state === "CHECK" && !hasDates) ? Boolean(note) : Boolean(deadline) && state !== "CHECK";
  const showDetail = !saidAbove || today > record.year.endDate;
  const contact = state === "CLOSED" || state === "CHECK" ? parsePeople(profile.sponsors).find((p) => p.email) : undefined;

  return (
    <ClubBox labelledBy="join-title" className={className}>
      <div className={clsx("flex items-center gap-3.5 px-5 py-4.5 sm:px-5.5", look.top)}>
        <span className={clsx("grid size-11 shrink-0 place-items-center rounded-full text-xl text-white", look.circle)}>
          <Icon name={look.icon} />
        </span>
        <div className="min-w-0">
          <h2 id="join-title" className="text-[0.90625rem] leading-tight">
            Can I join?
          </h2>
          <p className="text-xl leading-tight font-semibold break-words">{label}</p>
        </div>
      </div>
      <div className="space-y-4 px-5 pt-4.5 pb-5 text-[0.9375rem] sm:px-5.5 sm:pb-5.5">
        {facts.length > 0 ? (
          <dl className="space-y-2.5">
            {facts.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4">
                <dt className="shrink-0 text-ink-muted">{term}</dt>
                <dd className="min-w-0 text-right font-semibold break-words">{value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {showDetail ? <p>{detail}</p> : null}
        {note ? <RichText text={note} /> : null}
        {interest}
        {profile.signup_url && state !== "CLOSED" ? (
          <a href={profile.signup_url} target="_blank" rel="noopener noreferrer" className={clubButtonClass("outline")}>
            <Icon name="link" />
            Open the club’s sign-up form<span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null}
        {contact ? (
          <a href={`mailto:${contact.email}`} className={clubButtonClass(interest ? "outline" : "filled")}>
            <Icon name="mail" />
            <span className="min-w-0 break-words">Email {contact.name}</span>
          </a>
        ) : null}
      </div>
    </ClubBox>
  );
}
