import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { loadClubName, loadHistory } from "@/features/admin/queries";
import { ToolHeader } from "@/features/admin/tool-header";
import { formatTime } from "@/lib/activities/schedule";
import { describeLogEntry, type LogEntry } from "@/lib/admin/history";
import { requireArea } from "@/lib/auth/session";
import { formatPlainDate, utcToZoned } from "@/lib/dates/zoned";
import { isId } from "@/lib/validation/fields";

export const metadata: Metadata = { title: "History" };

/** Newest first: every day with its entries. */
function byDay(entries: LogEntry[], timeZone: string) {
  const days: { date: string; entries: (LogEntry & { time: string })[] }[] = [];
  for (const entry of entries) {
    const { date, time } = utcToZoned(entry.at, timeZone);
    if (days.at(-1)?.date !== date) days.push({ date, entries: [] });
    days.at(-1)!.entries.push({ ...entry, time });
  }
  return days;
}

export default async function HistoryPage({ params, searchParams }: PageProps<"/s/[schoolSlug]/admin/history">) {
  const { schoolSlug } = await params;
  const { club, before } = await searchParams;
  const { school } = await requireArea(schoolSlug, "admin");
  const clubId = isId(club) ? club : null;
  const start = Number(before);
  const [{ entries, older }, clubName] = await Promise.all([
    loadHistory(school.id, clubId, Number.isSafeInteger(start) && start > 0 ? start : null),
    clubId ? loadClubName(school.id, clubId) : null,
  ]);
  const here = `/s/${schoolSlug}/admin/history`;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <ToolHeader schoolSlug={schoolSlug} title={clubName ? `History of ${clubName}` : "History"} intro="Who changed what. Only administrators can see this.">
        {clubId ? (
          <Link href={here} className={buttonClass("secondary")}>
            History of all clubs
          </Link>
        ) : null}
      </ToolHeader>
      {entries.length === 0 ? (
        <p className={`${cardClass} px-5 py-6 text-center text-ink-muted`}>Nothing here yet.</p>
      ) : (
        byDay(entries, school.timezone).map((day) => (
          <section key={day.date} aria-labelledby={`day-${day.date}`} className="space-y-2">
            <h2 id={`day-${day.date}`} className="font-semibold">
              {formatPlainDate(day.date, true)}
            </h2>
            <ul className={`${cardClass} divide-y divide-line`}>
              {day.entries.map((entry) => (
                <Entry key={entry.id} entry={entry} schoolSlug={schoolSlug} />
              ))}
            </ul>
          </section>
        ))
      )}
      {older ? (
        <Link href={`${here}?${new URLSearchParams({ ...(clubId && { club: clubId }), before: String(older) })}`} className={buttonClass("secondary")}>
          Show older
        </Link>
      ) : null}
    </div>
  );
}

function Entry({ entry, schoolSlug }: { entry: LogEntry & { time: string }; schoolSlug: string }) {
  const { who, before, after } = describeLogEntry(entry);
  return (
    <li className="flex gap-3 px-4 py-2.5 sm:gap-5 sm:px-5">
      <time dateTime={entry.at} className="w-16 shrink-0 text-sm leading-6 text-ink-muted tabular-nums sm:w-18 sm:text-right">
        {formatTime(entry.time)}
      </time>
      <p className="min-w-0 break-words">
        <span className="font-semibold">{who}</span> {before}
        {entry.club ? (
          <>
            {" "}
            {entry.club.id ? (
              <Link href={`/s/${schoolSlug}/staff/activities/${entry.club.id}/preview`} className="text-brand underline underline-offset-2">
                {entry.club.name}
              </Link>
            ) : (
              <span className="italic">{entry.club.name}</span>
            )}
          </>
        ) : null}
        {after ? ` ${after}` : ""}.
      </p>
    </li>
  );
}
