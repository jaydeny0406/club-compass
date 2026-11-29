// The student-facing activity page. Staff preview renders this exact component.
import { CategoryChip, Pill } from "./badges";
import { EXPERIENCE_OPTIONS, JOIN_TYPE_OPTIONS, NATURE_OPTIONS, isBeginnerFriendly, labelFor } from "@/lib/activities/catalog";
import {
  NOT_PROVIDED,
  formatAnswer,
  formatFee,
  formatGrades,
  formatSeasons,
  formatWeeklyHours,
  orNotProvided,
} from "@/lib/activities/format";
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
          {activity.shortName ? <span className="ml-2 text-xl font-medium text-ink-muted">({activity.shortName})</span> : null}
        </h1>
        <p className={profile.summary ? "text-lg" : "italic text-ink-muted"}>{profile.summary ?? NOT_PROVIDED}</p>
        {joinAnswer}
        <Facts
          items={[
            ["Time commitment", formatWeeklyHours(profile.weekly_hours_min, profile.weekly_hours_typical, profile.weekly_hours_max)],
            ["Season", formatSeasons(profile.seasons)],
            ["How to join", joinMethod ?? NOT_PROVIDED],
            ["Experience", labelFor(EXPERIENCE_OPTIONS, profile.experience_level) ?? NOT_PROVIDED],
            ["Fees", formatFee(profile.has_fees, profile.fee_amount)],
            ["Current members", profile.approx_participants !== null ? `About ${profile.approx_participants}` : NOT_PROVIDED],
          ]}
        />
      </header>

      <Section id="about" title="What it is">
        <Prose label="Description" value={profile.description} />
        <Prose label="What students do" value={profile.what_students_do} />
        <Prose label="A typical meeting or practice" value={profile.typical_session} />
        <Prose label="Goals" value={profile.goals} />
        <Prose label="Who might enjoy it" value={profile.ideal_student} />
        <Facts items={[["Style", labelFor(NATURE_OPTIONS, profile.nature) ?? NOT_PROVIDED]]} />
      </Section>

      {schedule ? (
        <Section id="schedule" title="When it meets">
          {schedule}
        </Section>
      ) : null}

      {events ? (
        <Section id="events" title="Events and deadlines">
          {events}
        </Section>
      ) : null}

      <Section id="joining" title="How to join">
        <Prose label="Steps" value={profile.join_steps} />
        {profile.signup_url ? (
          <p>
            <a href={profile.signup_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">
              Open the sign-up form<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        ) : null}
        <Facts
          items={[
            ["Who can join", formatGrades(profile.grade_levels)],
            ["Join method", joinMethod ?? NOT_PROVIDED],
            ["Maximum members", profile.max_participants !== null ? String(profile.max_participants) : "No limit given"],
            ["Experience notes", orNotProvided(profile.experience_notes)],
            ["Other requirements", orNotProvided(profile.prerequisites)],
            ["Course requirements", orNotProvided(profile.course_prerequisites)],
          ]}
        />
      </Section>

      <Section id="time" title="Time commitment">
        <Facts
          items={[
            ["Hours per week", formatWeeklyHours(profile.weekly_hours_min, profile.weekly_hours_typical, profile.weekly_hours_max)],
            ["Work outside meetings", formatAnswer(profile.outside_work)],
            ["Weekends", formatAnswer(profile.weekend_commitment)],
            ["Evenings", formatAnswer(profile.evening_commitment)],
            ["Travel", formatAnswer(profile.travel_required)],
            ["Overnight travel", formatAnswer(profile.overnight_travel)],
            ["Changes by season", formatAnswer(profile.seasonal_variation)],
            ["Major events per year", profile.major_events_per_year !== null ? String(profile.major_events_per_year) : NOT_PROVIDED],
          ]}
        />
        <Prose label="Busiest periods" value={profile.busy_periods} />
      </Section>

      <Section id="contact" title="Leaders and contact">
        <Facts
          items={[
            ["Sponsor / coach", orNotProvided(profile.sponsor_names)],
            [
              "Email",
              profile.contact_email ? (
                <a href={`mailto:${profile.contact_email}`} className="text-brand underline">
                  {profile.contact_email}
                </a>
              ) : (
                NOT_PROVIDED
              ),
            ],
            ["Student leaders", orNotProvided(profile.student_leaders)],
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
        <Prose label="Questions? Here's how to ask" value={profile.question_instructions} />
        <Prose label="Where to go for the next meeting" value={profile.next_meeting_info} />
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

      <Section id="practical" title="Costs and practical details">
        <Facts
          items={[
            ["Fees", formatFee(profile.has_fees, profile.fee_amount)],
            ["About the fees", orNotProvided(profile.fee_notes)],
            ["Other costs", orNotProvided(profile.additional_costs)],
            ["Equipment / uniform", orNotProvided(profile.equipment)],
            ["Transportation", orNotProvided(profile.transportation)],
            ["Fundraising", orNotProvided(profile.fundraising)],
          ]}
        />
        <Prose label="Other notes" value={profile.practical_notes} />
      </Section>
    </article>
  );
}
