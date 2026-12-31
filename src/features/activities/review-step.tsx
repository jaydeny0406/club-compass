import { Link } from "@/components/ui/link";
import { buttonClass } from "@/components/ui/styles";
import type { Completeness } from "@/lib/activities/completeness";
import { formatDate } from "@/lib/activities/format";
import type { ProfileRow } from "@/lib/activities/records";
import { StatusActions } from "./status-actions";
import { stepHref } from "./step-nav";

/** The last step: what's missing, key dates, and the submit/publish/review buttons. */
export function ReviewStep({
  schoolSlug,
  activityId,
  profile,
  completeness,
  timeZone,
  isAdmin,
  requireReview,
  importHref,
}: {
  schoolSlug: string;
  activityId: string;
  profile: ProfileRow;
  completeness: Completeness;
  timeZone: string;
  isAdmin: boolean;
  requireReview: boolean;
  /** Set while the import that made this activity isn't finished: it is published from there. */
  importHref: string | null;
}) {
  const base = `/s/${schoolSlug}/staff/activities/${activityId}`;
  const missing = completeness.missing;
  const date = (iso: string | null) => (iso ? formatDate(iso, timeZone) : "Not yet");

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h3 className="font-semibold">
          {missing.length === 0
            ? "All required answers are complete."
            : `${missing.length} required ${missing.length === 1 ? "answer is" : "answers are"} missing`}
        </h3>
        {missing.length > 0 ? (
          <ul>
            {missing.map((m) => (
              <li key={m.key}>
                <Link href={stepHref(`${base}/edit`, m.step)} className="inline-block py-1 text-brand underline">
                  Step {m.step}: {m.label}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <p>
        <Link href={`${base}/preview`} className="font-semibold text-brand underline">
          Preview exactly what students will see
        </Link>
      </p>
      <dl className="grid gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-ink-muted">Submitted</dt>
          <dd>{date(profile.submitted_at)}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">First published</dt>
          <dd>{date(profile.published_at)}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Last confirmed up to date</dt>
          <dd>{date(profile.last_verified_at)}</dd>
        </div>
      </dl>
      {importHref ? (
        <Link href={importHref} className={buttonClass("primary")}>
          Back to the import to publish it
        </Link>
      ) : (
        <StatusActions
          schoolSlug={schoolSlug}
          activityId={activityId}
          status={profile.status}
          isAdmin={isAdmin}
          requireReview={requireReview}
          canSubmit={missing.length === 0}
        />
      )}
    </div>
  );
}
