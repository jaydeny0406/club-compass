// The student-facing activity page. Staff preview renders this exact component.
import { CategoryChip, Pill } from "./badges";
import { RichText } from "./rich-text";
import { EXPERIENCE_OPTIONS, JOIN_TYPE_OPTIONS, NATURE_OPTIONS, TEAM_FORMAT_OPTIONS, isBeginnerFriendly, labelFor } from "@/lib/activities/catalog";
import { NOT_PROVIDED, formatAnswer, formatSeasons, formatWeeklyHours, orNotProvided } from "@/lib/activities/format";
import { formatPlainDate } from "@/lib/dates/zoned";
import { parsePeople, type Person } from "@/lib/activities/people";
import { sortedCategories, type ActivityRecord } from "@/lib/activities/records";
import { cardClass } from "@/components/ui/styles";

type Props = {
  record: ActivityRecord;
  /** "When it meets" content (Milestone 3). */
  schedule?: React.ReactNode;
  /** Upcoming events content (Milestone 3). */
  events?: React.ReactNode;
  /** "Can I join?" answer shown at the top (Milestone 3). */
  joinAnswer?: React.ReactNode;
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={`${cardClass} space-y-3 p-5`}>
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([term, value]) => (
        <div key={term}>
          <dt className="text-sm text-ink-muted">{term}</dt>
          <dd className={value === NOT_PROVIDED ? "text-ink-muted italic" : "font-medium"}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Names with their titles (and teachers' emails), one per line; "Not provided" when empty. */
function people(list: Person[]): React.ReactNode {
  if (list.length === 0) return NOT_PROVIDED;
  return (
    <ul className="space-y-0.5">
      {list.map((p, i) => (
        <li key={`${p.name}-${i}`}>
          {p.name}
          {p.title ? <span className="font-normal text-ink-muted"> · {p.title}</span> : null}
          {p.email ? (
            <a href={`mailto:${p.email}`} className="block break-all text-sm font-normal text-brand underline">
              {p.email}
            </a>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function contactEmail(email: string | null): React.ReactNode {
  if (!email) return NOT_PROVIDED;
  return (
    <a href={`mailto:${email}`} className="text-brand underline">
      {email}
    </a>
  );
}

/** The optional "Good to know" answers that have something in them. */
function goodToKnow(profile: ActivityRecord["profile"]) {
  return [
    { label: "Service hours", answer: profile.service_hours, notes: profile.service_hours_notes },
    { label: "Travel", answer: profile.travel, notes: profile.travel_notes },
    { label: "Dues and fees", answer: profile.dues, notes: profile.dues_notes },
  ].filter((item) => item.answer !== null || Boolean(item.notes?.trim()));
}

function Prose({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink-muted">{label}</h3>
      <p className={value ? "whitespace-pre-line" : "italic text-ink-muted"}>{value || NOT_PROVIDED}</p>
    </div>
  );
}

export function ActivityProfileView({ record, schedule, events, joinAnswer }: Props) {
  const { activity, profile } = record;
  const categories = sortedCategories(record.categories);
  const joinLabel = labelFor(JOIN_TYPE_OPTIONS, profile.join_type);
  const joinMethod = profile.join_type === "OTHER" && profile.join_type_other ? profile.join_type_other : joinLabel;
  const hours = formatWeeklyHours(profile.weekly_hours_typical, profile.weekly_hours_max);
  const extras = goodToKnow(profile);
  const sponsors = parsePeople(profile.sponsors);

  return (
    <article className="space-y-5" aria-labelledby="activity-title">
      <header className={`${cardClass} space-y-3 p-5`}>
        <div className="flex flex-wrap items-center gap-2">
          <Pill>{activity.typeName}</Pill>
          {categories.map((c) => (
            <CategoryChip key={c.id} name={c.name} colorKey={c.colorKey} primary={c.isPrimary} />
          ))}
          {isBeginnerFriendly(profile.experience_level) ? <Pill tone="success">✓ Beginner friendly</Pill> : null}
        </div>
        <h1 id="activity-title" className="text-3xl font-bold tracking-tight">
          {activity.name}
        </h1>
        <p className={profile.summary ? "whitespace-pre-line text-lg" : "italic text-ink-muted"}>{profile.summary ?? NOT_PROVIDED}</p>
        {joinAnswer}
        <Facts
          items={[
            ["Time commitment", hours],
            ["Season", formatSeasons(profile.seasons)],
            ["How to join", joinMethod ?? NOT_PROVIDED],
            ["Experience", labelFor(EXPERIENCE_OPTIONS, profile.experience_level) ?? NOT_PROVIDED],
            ["Current members", profile.approx_participants !== null ? `About ${profile.approx_participants}` : NOT_PROVIDED],
          ]}
        />
      </header>

      <Section id="about" title="What it is">
        <Prose label="A typical meeting or practice" value={profile.typical_session} />
        <Facts
          items={[
            ["Individual or team", labelFor(TEAM_FORMAT_OPTIONS, profile.team_format) ?? NOT_PROVIDED],
            [
              "Style",
              profile.natures.length
                ? profile.natures.map((n) => labelFor(NATURE_OPTIONS, n)).filter(Boolean).join(", ")
                : NOT_PROVIDED,
            ],
          ]}
        />
      </Section>

      {profile.what_we_do?.trim() ? (
        <Section id="what-we-do" title="What we do">
          <RichText text={profile.what_we_do} />
        </Section>
      ) : null}

      <Section id="time" title="Time commitment">
        <Facts
          items={[
            ["Hours per week", hours],
            ["Weekends", formatAnswer(profile.weekend_commitment)],
            ["Major events per year", profile.major_events_per_year !== null ? String(profile.major_events_per_year) : NOT_PROVIDED],
          ]}
        />
      </Section>

      {schedule ? (
        <Section id="schedule" title="When it meets">
          {schedule}
        </Section>
      ) : null}

      {events ? (
        <Section id="events" title="Events">
          {events}
        </Section>
      ) : null}

      {extras.length > 0 ? (
        <Section id="good-to-know" title="Good to know">
          <dl className="space-y-4">
            {extras.map((item) => (
              <div key={item.label}>
                <dt className="text-sm text-ink-muted">{item.label}</dt>
                {item.answer ? <dd className="font-medium">{formatAnswer(item.answer)}</dd> : null}
                {item.notes?.trim() ? (
                  <dd>
                    <RichText text={item.notes} />
                  </dd>
                ) : null}
              </div>
            ))}
          </dl>
        </Section>
      ) : null}

      <Section id="contact" title="Leaders and contact">
        <Facts
          items={[
            ["Teachers, coaches or sponsors", people(sponsors)],
            ...(profile.contact_email || !sponsors.some((s) => s.email) ? [["Email", contactEmail(profile.contact_email)] as [string, React.ReactNode]] : []),
            ["Student leaders", people(parsePeople(profile.student_leaders))],
            [
              "Website",
              profile.website_url ? (
                <a href={profile.website_url} target="_blank" rel="noopener noreferrer" className="text-brand underline">
                  Visit website<span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                NOT_PROVIDED
              ),
            ],
          ]}
        />
        <Prose label="Where to go for the next meeting" value={profile.next_meeting_info} />
        {profile.stay_in_touch?.trim() ? (
          <div>
            <h3 className="text-sm font-semibold text-ink-muted">Stay in touch</h3>
            <RichText text={profile.stay_in_touch} />
          </div>
        ) : null}
        {profile.social_links.length > 0 ? (
          <div>
            <h3 className="text-sm font-semibold text-ink-muted">Social media</h3>
            <ul className="list-disc pl-5">
              {profile.social_links.map((link) => (
                <li key={link}>
                  <a href={link} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Section>

      <Section id="joining" title="How to join">
        {profile.signup_url ? (
          <p>
            <a href={profile.signup_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">
              Open the sign-up form<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        ) : null}
        <Facts
          items={[
            ["Join method", joinMethod ?? NOT_PROVIDED],
            ["Sign-up deadline", profile.join_window_end ? formatPlainDate(profile.join_window_end, true) : NOT_PROVIDED],
            ["Maximum members", profile.max_participants !== null ? String(profile.max_participants) : "No limit given"],
            ["Experience notes", orNotProvided(profile.experience_notes)],
          ]}
        />
      </Section>

    </article>
  );
}
