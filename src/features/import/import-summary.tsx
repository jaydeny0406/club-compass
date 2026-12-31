// What came out of an import: the clubs that were added, and what was left out and why.
import { Link } from "@/components/ui/link";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import type { ClubView } from "@/lib/import/club-view";
import type { LeftOut, LeftOutReason } from "@/lib/import/types";
import type { ImportDetail } from "./queries";
import { approximateCost } from "./reader";

const REASONS: { reason: LeftOutReason; title: string }[] = [
  { reason: "SPORT", title: "Sports, which are never added" },
  { reason: "LISTED_ONLY", title: "Only a name, with no information about the club" },
  { reason: "OTHER", title: "Not a club" },
  { reason: "NOT_READ", title: "Text that wasn’t read" },
];

/** Nothing in the document disappears silently. */
export function LeftOutList({ leftOut }: { leftOut: LeftOut[] }) {
  if (leftOut.length === 0) return null;
  return (
    <section aria-labelledby="left-out" className="space-y-3">
      <h2 id="left-out" className="text-lg font-semibold">
        Left out
      </h2>
      <dl className="space-y-3 text-sm">
        {REASONS.map(({ reason, title }) => {
          const names = leftOut.filter((l) => l.reason === reason).map((l) => l.name);
          return names.length === 0 ? null : (
            <div key={reason}>
              <dt className="font-semibold">{title}</dt>
              <dd className="text-ink-muted">{names.join(" · ")}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function ClubLinks({ title, clubs, href }: { title: string; clubs: ClubView[]; href: (club: ClubView) => string | null }) {
  if (clubs.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">
        {title} ({clubs.length})
      </h2>
      <ul className="gap-x-8 text-sm sm:columns-2">
        {clubs.map((club) => {
          const link = href(club);
          const name = club.page?.name ?? club.name;
          return (
            <li key={club.id} className="break-inside-avoid py-1">
              {link ? (
                <Link href={link} className="font-semibold text-brand underline-offset-2 hover:underline">
                  {name}
                </Link>
              ) : (
                name
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FinishedClubs({ clubs, schoolSlug }: { clubs: ClubView[]; schoolSlug: string }) {
  if (clubs.length === 0) return null;
  const editor = (club: ClubView) => (club.page ? `/s/${schoolSlug}/staff/activities/${club.page.id}/preview` : null);
  return (
    <div className={`${cardClass} space-y-5 p-4`}>
      <ClubLinks title="Published" clubs={clubs.filter((c) => c.status === "PUBLISHED")} href={editor} />
      <ClubLinks title="Given to their teachers to finish" clubs={clubs.filter((c) => c.status === "HANDED_OVER")} href={editor} />
    </div>
  );
}

export function ImportSummary({ detail, schoolSlug }: { detail: ImportDetail; schoolSlug: string }) {
  const { clubs } = detail;
  const published = clubs.filter((c) => c.status === "PUBLISHED").length;
  const handedOver = clubs.filter((c) => c.status === "HANDED_OVER").length;
  const skipped = clubs.filter((c) => c.status === "SKIPPED");
  const cost = approximateCost(detail.usage);
  const parts = [published > 0 ? `${published} published` : null, handedOver > 0 ? `${handedOver} given to their teachers to finish` : null, skipped.length > 0 ? `${skipped.length} not added` : null];
  return (
    <div className="space-y-6">
      <Notice tone="success" title="This import is finished">
        <p>{parts.filter(Boolean).join(", ") || "Nothing was added"}.</p>
        {published + handedOver > 0 ? (
          <p>The site doesn’t email teachers, so let them know. They sign in with their school account and find their clubs under My Activities.</p>
        ) : null}
        {cost > 0 ? <p>Reading it cost about ${Math.max(cost, 0.01).toFixed(2)} on the AI account.</p> : null}
      </Notice>
      <div className="flex flex-wrap gap-3">
        <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("primary")}>
          See what students see
        </Link>
        <Link href={`/s/${schoolSlug}/admin/activities`} className={buttonClass("secondary")}>
          All clubs
        </Link>
      </div>
      <FinishedClubs clubs={clubs} schoolSlug={schoolSlug} />
      {skipped.length > 0 || detail.leftOut.length > 0 ? (
        <div className={`${cardClass} space-y-5 p-4`}>
          <ClubLinks title="Left as they were" clubs={skipped.filter((c) => c.mode !== "NEW")} href={(c) => (c.page ? `/s/${schoolSlug}/staff/activities/${c.page.id}/preview` : null)} />
          <ClubLinks title="Skipped" clubs={skipped.filter((c) => c.mode === "NEW")} href={() => null} />
          <LeftOutList leftOut={detail.leftOut} />
        </div>
      ) : null}
    </div>
  );
}
