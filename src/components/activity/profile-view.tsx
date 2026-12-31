// The student-facing club page (docs/design/club-page). Staff preview renders this exact component.
// Answers nobody filled in are simply not there; only the essentials can't be missing once published.
import { ClubBanner } from "./club-banner";
import { ClubCard } from "./club-card";
import { ClubEvents } from "./club-events";
import { ClubPicture } from "./club-picture";
import { JoinCard } from "./join-card";
import { Leadership } from "./leadership";
import { MeetingDetails } from "./meeting-details";
import { RichText } from "./rich-text";
import { YearAtAGlance } from "./year-chart";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { categoryColors } from "@/lib/activities/catalog";
import { lastYearNote, uncheckedSource } from "@/lib/activities/page-check";
import { primaryCategory, type ActivityRecord } from "@/lib/activities/records";
import { upcomingEvents } from "@/lib/activities/schedule";

type Fact = { value: string; spoken?: string; label: string };

function factsOf({ approx_participants: members, major_events_per_year: events, service_hours: service }: ActivityRecord["profile"]): Fact[] {
  const facts: Fact[] = [];
  if (members !== null) facts.push({ value: `~${members}`, spoken: `About ${members}`, label: members === 1 ? "member" : "members" });
  if (events !== null) facts.push({ value: events === 0 ? "No" : String(events), label: `big ${events === 1 ? "event" : "events"} a year` });
  if (service) facts.push({ value: service === "NO" ? "No" : "Yes", label: service === "YES" && facts.length === 0 ? "students can earn service hours" : "service hours" });
  return facts;
}

function Facts({ facts }: { facts: Fact[] }) {
  if (facts.length === 0) return null;
  const number = (f: Fact) => (
    <strong className="block text-[1.625rem] leading-tight font-bold text-club sm:text-3xl">
      {f.spoken ? (
        <>
          <span aria-hidden="true">{f.value}</span>
          <span className="sr-only">{f.spoken}</span>
        </>
      ) : (
        f.value
      )}{" "}
    </strong>
  );
  return (
    <ul className="mt-5 flex gap-2 sm:gap-3">
      {facts.length === 1 ? (
        <li className="flex flex-1 items-baseline gap-2.5 rounded-xl border border-line px-4 py-3.5 text-ink-muted">
          {number(facts[0]!)}
          {facts[0]!.label}
        </li>
      ) : (
        facts.map((f) => (
          <li key={f.label} className="min-w-0 flex-1 rounded-xl border border-line p-3 text-[0.90625rem] leading-snug text-ink-muted sm:px-4.5 sm:py-4">
            {number(f)}
            {f.label}
          </li>
        ))
      )}
    </ul>
  );
}

type Props = {
  record: ActivityRecord;
  timeZone: string;
  /** "YYYY-MM-DD" at the school. */
  today: string;
  /** What goes above the club's name: the way back, Compare and Save. */
  toolbar?: React.ReactNode;
  /** The "I'm interested" button, or what the student already sent. */
  interest?: React.ReactNode;
};

export function ActivityProfileView({ record, timeZone, today, toolbar, interest }: Props) {
  const { profile, activity } = record;
  const events = upcomingEvents(record.events, timeZone, today);
  const oldNote = uncheckedSource(profile) === "LAST_YEAR" ? lastYearNote(record.year.label) : null;
  return (
    <article className="club-page" style={categoryColors(primaryCategory(record)?.colorKey ?? "other")} aria-labelledby="activity-title">
      <ClubBanner record={record} toolbar={toolbar} />
      {oldNote ? (
        <Notice tone="warning" title={oldNote.title} className="mt-4 text-[0.9375rem] sm:mt-7 sm:-mb-1">
          {oldNote.text}
        </Notice>
      ) : null}
      {/* Two columns on a computer. On a phone every section is one below the other, in the order-* order. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 pt-4 sm:gap-6 sm:pt-7 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)] lg:gap-6">
          <ClubCard id="about" title="About Our Club" className="order-1">
            {activity.picture ? <ClubPicture picture={activity.picture} size="large" alt={`Picture of ${activity.name}`} className="mb-5 rounded-xl" /> : null}
            {profile.summary ? (
              <div className="text-[1.0625rem] leading-relaxed sm:text-[1.15625rem]">
                <RichText text={profile.summary} />
              </div>
            ) : (
              <p className="text-ink-muted italic">No summary yet.</p>
            )}
            {profile.typical_session ? (
              <div className="mt-5 flex gap-3 rounded-xl bg-club-tint p-4 sm:gap-4 sm:px-5 sm:py-4.5">
                <span className="grid size-10.5 shrink-0 place-items-center rounded-[0.6875rem] bg-club text-[1.1875rem] text-white">
                  <Icon name="team" />
                </span>
                <div className="min-w-0 space-y-1">
                  <h3 className="leading-tight font-semibold">What practice looks like</h3>
                  <RichText text={profile.typical_session} />
                </div>
              </div>
            ) : null}
            <Facts facts={factsOf(profile)} />
          </ClubCard>
          <ClubEvents events={events} timeZone={timeZone} className="order-4" />
          <YearAtAGlance record={record} events={events} timeZone={timeZone} className="order-5" />
        </div>
        <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)] lg:gap-6">
          <JoinCard record={record} timeZone={timeZone} today={today} interest={interest} className="order-2" />
          <MeetingDetails record={record} className="order-3" />
          <Leadership record={record} className="order-6" />
        </div>
      </div>
    </article>
  );
}
