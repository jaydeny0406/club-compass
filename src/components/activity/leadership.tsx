import clsx from "clsx";
import { ClubCard } from "./club-card";
import { EmailText } from "@/components/ui/email-text";
import { Icon } from "@/components/ui/icon";
import { siteName } from "@/lib/activities/links";
import { initials, parsePeople, type Person } from "@/lib/activities/people";
import type { ActivityRecord } from "@/lib/activities/records";

function People({ title, people, strong }: { title: string; people: Person[]; strong?: boolean }) {
  if (people.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2.5 text-[0.90625rem] font-medium text-ink-muted">{title}</h3>
      <ul className="space-y-3">
        {people.map((p, i) => (
          <li key={`${p.name}-${i}`} className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={clsx("grid size-10.5 shrink-0 place-items-center rounded-full text-[0.9375rem] font-semibold", strong ? "bg-club text-white" : "bg-club-tint text-club-deep")}
            >
              {initials(p.name)}
            </span>
            <div className="min-w-0 leading-snug">
              <p className="break-words">
                <span className="font-semibold">{p.name}</span>
                {p.title ? <span className="text-ink-muted"> · {p.title}</span> : null}
              </p>
              {p.email ? (
                <a href={`mailto:${p.email}`} className="-my-0.5 block py-1 text-[0.90625rem] text-club-deep underline underline-offset-2">
                  <EmailText>{p.email}</EmailText>
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Who runs the club, and its website and social media when there are any. */
export function Leadership({ record, className }: { record: ActivityRecord; className?: string }) {
  const { profile } = record;
  const sponsors = parsePeople(profile.sponsors);
  const leaders = parsePeople(profile.student_leaders);
  const links = [
    ...(profile.website_url ? [{ url: profile.website_url, name: "Website", icon: "globe" as const }] : []),
    ...profile.social_links.map((url) => ({ url, name: siteName(url), icon: siteName(url) === "Instagram" ? ("instagram" as const) : ("link" as const) })),
  ];
  const hasPeople = sponsors.length + leaders.length > 0;
  if (!hasPeople && links.length === 0) return null;
  const title = !hasPeople ? "Website and social media" : links.length > 0 ? "Club leadership and website" : "Club leadership";
  return (
    <ClubCard id="leadership" title={title} size="side" className={className}>
      <div className="space-y-4.5">
        <People title="Teachers and sponsors" people={sponsors} strong />
        <People title="Student leaders" people={leaders} />
        {links.length > 0 ? (
          <div>
            {hasPeople ? <h3 className="mb-2.5 text-[0.90625rem] font-medium text-ink-muted">Website and social media</h3> : null}
            <ul className={clsx("grid gap-2", links.length > 1 && "grid-cols-2")}>
              {links.map((link) => (
                <li key={link.url} className="min-w-0">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link.url}
                    className="flex min-h-11 items-center justify-center gap-2.25 rounded-[0.625rem] bg-club-tint px-2 py-2 text-[0.9375rem] font-medium text-club-deep hover:bg-club-mid"
                  >
                    <Icon name={link.icon} />
                    <span className="min-w-0 truncate">{link.name}</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </ClubCard>
  );
}
