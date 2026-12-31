import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { notFound } from "next/navigation";
import { staffPageTitle } from "@/features/activities/page-title";
import { loadEditableRecord } from "@/features/activities/queries";
import { InterestedList, type ListedStudent } from "@/features/interest/interested-list";
import { loadInterestedStudents } from "@/features/interest/queries";
import { EmailText } from "@/components/ui/email-text";
import { Notice } from "@/components/ui/notice";
import { cardClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/activities/format";
import { joinStatusFor } from "@/lib/activities/join-input";
import { requireArea } from "@/lib/auth/session";
import { todayInZone } from "@/lib/dates/zoned";

type Props = PageProps<"/s/[schoolSlug]/staff/activities/[activityId]/interested">;

export const generateMetadata = ({ params }: Props): Promise<Metadata> => staffPageTitle(params, (club) => `Interested students, ${club}`);

export default async function InterestedStudentsPage({ params }: Props) {
  const { schoolSlug, activityId } = await params;
  const ctx = await requireArea(schoolSlug, "staff");
  const record = await loadEditableRecord(ctx, activityId);
  if (!record) notFound();

  const { activity, profile, year } = record;
  const timeZone = ctx.school.timezone;
  const everyone = await loadInterestedStudents(ctx.school.id, activityId, year.id);
  const interested: ListedStudent[] = everyone
    .filter((s) => !s.withdrawnAt)
    .map((s) => ({ ...s, interestedOn: formatDate(s.interestedAt, timeZone), added: s.addedAt !== null }));
  const left = everyone.filter((s) => s.withdrawnAt).sort((a, b) => b.withdrawnAt!.localeCompare(a.withdrawnAt!));
  const isPublished = profile.status === "PUBLISHED" && !activity.isRetired;
  const isClosed = joinStatusFor(record, timeZone, todayInZone(timeZone)).state === "CLOSED";

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link href={`/s/${schoolSlug}/staff/activities`} className="text-sm font-semibold text-brand">
          ← My Activities
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Interested students</h1>
        <p className="text-lg">
          {activity.name} <span className="text-ink-muted">· {year.label} school year</span>
        </p>
        <p className="max-w-3xl text-ink-muted">
          These students pressed “I’m interested” on the club’s page. Club Compass doesn’t send the club’s emails, so add them to your own email list. Only this
          club’s teachers and the school’s administrators can see this page.
        </p>
      </div>

      {!isPublished ? (
        <Notice tone="info">Students can sign up here once the club’s page is published.</Notice>
      ) : isClosed ? (
        <Notice tone="info">
          Students can’t press “I’m interested” right now, because the club’s page says that joining is closed for this season.{" "}
          <Link href={`/s/${schoolSlug}/staff/activities/${activityId}/edit?step=6`} className="font-semibold underline">
            Change when students can join
          </Link>
        </Notice>
      ) : null}

      {interested.length > 0 ? (
        <InterestedList
          schoolSlug={schoolSlug}
          activityId={activityId}
          fileName={`interested-students-${activity.slug}.csv`}
          students={interested}
        />
      ) : (
        <p className={`${cardClass} p-6 text-ink-muted`}>{left.length > 0 ? "No interested students right now." : "Nobody has signed up yet. Students show up here as soon as they do."}</p>
      )}

      {left.length > 0 ? (
        <section aria-labelledby="no-longer" className="space-y-2">
          <h2 id="no-longer" className="text-lg font-semibold">
            No longer interested <span className="text-base font-medium text-ink-muted">({left.length})</span>
          </h2>
          <p className="text-ink-muted">If these students are on your email list, take them off.</p>
          <ul className={`${cardClass} divide-y divide-line`}>
            {left.map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2.5">
                <span className="min-w-0">
                  <span className="font-semibold">{s.name}</span> <EmailText>{s.email}</EmailText>
                </span>
                <span className="text-sm text-ink-muted">Since {formatDate(s.withdrawnAt!, timeZone)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
