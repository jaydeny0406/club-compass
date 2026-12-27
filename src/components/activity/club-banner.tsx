import { ClubArt } from "./club-art";
import { NATURE_PILLS, TEAM_PILLS, categoryIcon } from "./club-look";
import { Icon } from "@/components/ui/icon";
import { primaryCategory, sortedCategories, type ActivityRecord } from "@/lib/activities/records";

/** The top of the club page: name, format, category, style and keywords, in the category's color. */
export function ClubBanner({ record, toolbar }: { record: ActivityRecord; toolbar?: React.ReactNode }) {
  const { activity, profile } = record;
  const pills = [...profile.natures.map((n) => NATURE_PILLS[n]), ...(profile.team_format ? [TEAM_PILLS[profile.team_format]] : [])];
  return (
    <header className="club-banner relative overflow-hidden text-white">
      <ClubArt colorKey={primaryCategory(record)?.colorKey ?? "other"} />
      <div className="relative pt-5 pb-7 sm:pb-9">
        {toolbar ? <div className="mb-6 flex flex-wrap items-center justify-between gap-3 sm:mb-8">{toolbar}</div> : null}
        <ul aria-label="Format and categories" className="flex flex-wrap items-center gap-x-4.5 gap-y-1.5 text-base font-medium sm:text-[1.0625rem]">
          <li className="flex items-center gap-2">
            <Icon name="shield" />
            {activity.typeName}
          </li>
          {sortedCategories(record.categories).map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <Icon name={categoryIcon(c.colorKey)} />
              {c.name}
            </li>
          ))}
        </ul>
        <h1 id="activity-title" className="mt-1.5 mb-4 text-[2.625rem] leading-[1.05] font-bold tracking-[-0.015em] text-balance break-words sm:mt-2 sm:mb-5 sm:text-6xl">
          {activity.name}
        </h1>
        {pills.length > 0 ? (
          <ul aria-label="Style" className="flex flex-wrap gap-2">
            {pills.map((pill) => (
              <li key={pill.label} className="flex items-center gap-2 rounded-full bg-white/9 px-3.5 py-1.5 text-[0.9375rem] font-medium inset-ring inset-ring-white/30">
                <Icon name={pill.icon} />
                {pill.label}
              </li>
            ))}
          </ul>
        ) : null}
        {activity.tags.length > 0 ? (
          <ul aria-label="Keywords" className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.9375rem]">
            {activity.tags.map((tag) => (
              <li key={tag}>
                <span aria-hidden="true">#</span>
                {tag}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </header>
  );
}
