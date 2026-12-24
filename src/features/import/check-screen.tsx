// Everything an import found, grouped by what the admin has to do with it.
import type { Taxonomy } from "@/features/activities/queries";
import { Notice } from "@/components/ui/notice";
import { cardClass } from "@/components/ui/styles";
import { canPublish, countNewEditors, groupOf, type ClubGroup, type ClubView } from "@/lib/import/club-view";
import { ClubCard } from "./club-card";
import { GroupAction } from "./group-action";
import { FinishedClubs, LeftOutList } from "./import-summary";
import { KeepFocus } from "./keep-focus";
import { PublishBar } from "./publish-bar";
import type { ImportDetail } from "./queries";

const GROUPS: { key: ClubGroup; title: string; intro: string; open: boolean }[] = [
  { key: "look", title: "Take a look", intro: "Something in the document wasn’t clear. Say if each note is right, fix it, or let the teacher finish the page.", open: true },
  { key: "incomplete", title: "Can’t publish yet", intro: "The document doesn’t have an answer that every page needs. Add it yourself, or let the teacher finish the page.", open: true },
  { key: "failed", title: "Couldn’t be read", intro: "Try again, or skip the club and add it by hand.", open: true },
  { key: "existing", title: "Already on the site", intro: "These clubs have a page. What their teachers typed stays, and the document only fills in what’s blank.", open: true },
  { key: "ready", title: "Ready to publish", intro: "Nothing is missing. You can still change the name, category or teachers.", open: true },
  { key: "same", title: "Nothing new", intro: "The document has nothing to add to these pages. They stay as they are.", open: false },
  { key: "skipped", title: "Skipped", intro: "These won’t be added.", open: false },
];
const NEEDS_THE_ADMIN: ClubGroup[] = ["look", "incomplete", "failed"];

export function CheckScreen({ detail, schoolSlug, taxonomy }: { detail: ImportDetail; schoolSlug: string; taxonomy: Taxonomy }) {
  const byGroup = new Map<ClubGroup, ClubView[]>();
  for (const club of detail.clubs) {
    const group = groupOf(club);
    byGroup.set(group, [...(byGroup.get(group) ?? []), club]);
  }
  const inGroup = (key: ClubGroup) => byGroup.get(key) ?? [];
  const ready = detail.clubs.filter(canPublish);
  const shown = GROUPS.filter((g) => inGroup(g.key).length > 0);
  const choices = {
    formats: taxonomy.activityTypes.map(({ id, name }) => ({ id, name })),
    categories: taxonomy.categories.map(({ id, name }) => ({ id, name })),
  };

  if (detail.clubs.length === 0) {
    return (
      <div className="space-y-6">
        <Notice tone="warning" title="No clubs were found in this document">
          Check that it is the right file. If it is, try a different version of it, such as the original Word or Excel file. You can remove this import below.
        </Notice>
        <LeftOutList leftOut={detail.leftOut} />
      </div>
    );
  }

  return (
    <KeepFocus>
      <PublishBar
        schoolSlug={schoolSlug}
        importId={detail.id}
        ready={ready.map((c) => c.id)}
        same={inGroup("same").map((c) => c.id)}
        waiting={NEEDS_THE_ADMIN.reduce((n, key) => n + inGroup(key).length, 0)}
        editors={countNewEditors(ready)}
      />
      <nav aria-label="Groups of clubs">
        <ul className="flex flex-wrap gap-2">
          {shown.map((g) => (
            <li key={g.key}>
              <a href={`#${g.key}`} className="inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3 text-sm font-semibold text-brand hover:bg-brand-soft">
                {g.title} ({inGroup(g.key).length})
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {shown.map((g) => (
        <details key={g.key} id={g.key} open={g.open} className="scroll-mt-4 space-y-3">
          <summary className="cursor-pointer">
            <h2 className="inline text-xl font-bold">
              {g.title} ({inGroup(g.key).length})
            </h2>
          </summary>
          <p className="text-ink-muted">{g.intro}</p>
          <GroupAction schoolSlug={schoolSlug} importId={detail.id} group={g.key} clubs={inGroup(g.key)} />
          <ul className="space-y-3">
            {inGroup(g.key).map((club) => (
              <li key={club.id}>
                <ClubCard schoolSlug={schoolSlug} importId={detail.id} club={club} group={g.key} choices={choices} />
              </li>
            ))}
          </ul>
        </details>
      ))}
      <FinishedClubs clubs={inGroup("finished")} schoolSlug={schoolSlug} />
      {detail.leftOut.length > 0 ? (
        <div className={`${cardClass} p-4`}>
          <LeftOutList leftOut={detail.leftOut} />
        </div>
      ) : null}
    </KeepFocus>
  );
}
