import clsx from "clsx";
import { ClubCard } from "./club-card";
import { RichText } from "./rich-text";
import { SEASON_OPTIONS } from "@/lib/activities/catalog";
import { NOT_PROVIDED, formatSeasons } from "@/lib/activities/format";
import type { ActivityRecord } from "@/lib/activities/records";
import { WEEKDAYS, describeMeeting, seasonLabel, type Meeting } from "@/lib/activities/schedule";
import { formatWeeklyHours } from "@/lib/activities/weekly-hours";
import { formatPlainDate } from "@/lib/dates/zoned";

/** "Sep 8 – Apr 24", or how often when it runs all school year. */
function runs(m: Meeting, year: ActivityRecord["year"]): string | null {
  const allYear = (!m.start_date || m.start_date === year.startDate) && (!m.end_date || m.end_date === year.endDate);
  if (allYear) return m.season && m.season !== "YEAR_ROUND" ? seasonLabel(m.season) : describeMeeting(m).recurrence;
  if (!m.start_date) return `Until ${formatPlainDate(m.end_date!)}`;
  return m.end_date ? `${formatPlainDate(m.start_date)} – ${formatPlainDate(m.end_date)}` : `From ${formatPlainDate(m.start_date)}`;
}

function MeetingRow({ meeting, year }: { meeting: Meeting; year: ActivityRecord["year"] }) {
  const { days, time, precisionNote } = describeMeeting(meeting);
  const when = [days, time].filter(Boolean).join(", ");
  const optional = meeting.attendance_requirement === "OPTIONAL" ? <span className="font-normal text-ink-muted"> (optional)</span> : null;
  const where = [meeting.location, runs(meeting, year)].filter(Boolean).join(" · ");
  return (
    <li className="space-y-0.5 border-t border-line py-3 text-[0.9375rem] leading-snug">
      {meeting.title ? (
        <>
          <h3 className="text-base font-semibold">
            {meeting.title}
            {optional}
          </h3>
          <p className="text-base font-medium">{when}</p>
        </>
      ) : (
        <p className="text-base font-semibold">
          {when}
          {optional}
        </p>
      )}
      {where ? <p className="text-ink-muted">{where}</p> : null}
      {meeting.notes ? <p className="whitespace-pre-line text-ink-muted">{meeting.notes}</p> : null}
      {precisionNote ? <p className="text-ink-muted">{precisionNote}.</p> : null}
    </li>
  );
}

function Seasons({ seasons }: { seasons: ActivityRecord["profile"]["seasons"] }) {
  const chip = "rounded-lg border py-1 text-center text-sm font-medium";
  const on = "border-club bg-club text-white";
  if (seasons.includes("YEAR_ROUND")) return <p className={clsx(chip, on)}>Year-round</p>;
  return (
    <>
      <p className="sr-only">Season: {formatSeasons(seasons)}</p>
      <ul aria-hidden="true" className="grid grid-cols-4 gap-1.5">
        {SEASON_OPTIONS.filter((o) => o.value !== "YEAR_ROUND").map((o) => (
          <li key={o.value} className={clsx(chip, seasons.includes(o.value) ? on : "border-line bg-surface text-gray-500")}>
            {o.label}
          </li>
        ))}
      </ul>
    </>
  );
}

/** When it meets and how much time it takes. */
export function MeetingDetails({ record, className }: { record: ActivityRecord; className?: string }) {
  const { meetings, profile, year } = record;
  const days = new Set(meetings.flatMap((m) => m.weekdays));
  const hours = formatWeeklyHours(meetings, year, "long");
  const knowsHours = hours !== NOT_PROVIDED;
  return (
    <ClubCard id="meeting-details" title="Meeting details" size="side" className={className}>
      {days.size > 0 ? (
        // The lines below say the same in words.
        <ul aria-hidden="true" className="mb-4 grid grid-cols-7 gap-1.5 text-sm font-medium">
          {WEEKDAYS.map((d) => (
            <li key={d.value} className={clsx("grid h-9.5 place-items-center rounded-[0.5625rem]", days.has(d.value) ? "bg-club font-bold text-white" : "bg-gray-100 text-gray-500")}>
              {d.short[0]}
            </li>
          ))}
        </ul>
      ) : null}
      {meetings.length > 0 ? (
        <ul aria-label="Meeting times">
          {meetings.map((m) => (
            <MeetingRow key={m.id} meeting={m} year={year} />
          ))}
        </ul>
      ) : null}
      {profile.schedule_notes ? (
        <div className="border-t border-line py-3 text-[0.9375rem]">
          <RichText text={profile.schedule_notes} />
        </div>
      ) : null}
      {meetings.length === 0 && !profile.schedule_notes ? <p className="text-ink-muted italic">No meeting times yet.</p> : null}
      {knowsHours || profile.seasons.length > 0 ? (
        <div className="mt-1 space-y-3 rounded-xl bg-club-tint px-4 py-3.5">
          {knowsHours ? (
            <p className="text-[0.90625rem] leading-snug text-ink-muted">
              Time commitment <strong className="block text-[1.375rem] leading-tight font-bold text-club-deep">{hours}</strong>
            </p>
          ) : null}
          {profile.seasons.length > 0 ? <Seasons seasons={profile.seasons} /> : null}
        </div>
      ) : null}
    </ClubCard>
  );
}
