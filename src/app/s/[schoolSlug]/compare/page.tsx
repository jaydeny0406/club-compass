import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { listPublishedActivities } from "@/features/activities/queries";
import { buildCompareRows, parseCompareIds } from "@/lib/activities/compare";
import { primaryCategory } from "@/lib/activities/records";
import { todayInZone } from "@/lib/dates/zoned";
import { CategoryChip, LastYearPill } from "@/components/activity/badges";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { NOT_PROVIDED } from "@/lib/activities/format";

export const metadata: Metadata = { title: "Compare activities" };

export default async function ComparePage({ params, searchParams }: PageProps<"/s/[schoolSlug]/compare">) {
  const { schoolSlug } = await params;
  const ids = parseCompareIds((await searchParams).ids);
  const { school } = await requireArea(schoolSlug, "student");
  const all = await listPublishedActivities(school.id);
  const byId = new Map(all.map((r) => [r.activity.id, r]));
  const records = ids.map((id) => byId.get(id)).filter((r) => r !== undefined);
  const today = todayInZone(school.timezone);

  if (records.length < 2) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Compare activities</h1>
        <div className={`${cardClass} space-y-3 p-6`}>
          <p>Choose 2 to 4 activities to compare. Tick “Compare” on activity cards in Explore or Saved Activities.</p>
          <div className="flex gap-2">
            <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("primary", "sm")}>
              Explore activities
            </Link>
            <Link href={`/s/${schoolSlug}/saved`} className={buttonClass("secondary", "sm")}>
              Saved Activities
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const rows = buildCompareRows(records, school.timezone, today);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Compare activities</h1>
          <p className="text-ink-muted">Side by side, using what each activity&apos;s staff provided. No activity is ranked as better.</p>
        </div>
        <Link href={`/s/${schoolSlug}/explore`} className={buttonClass("secondary", "sm")}>
          Back to Explore
        </Link>
      </div>

      <div className={`${cardClass} relative overflow-x-auto`} tabIndex={0} role="region" aria-label="Comparison table (scroll sideways for more)">
        <table className="w-full table-fixed border-collapse text-left text-sm" style={{ minWidth: `${10 + records.length * 15}rem` }}>
          <caption className="sr-only">Comparison of {records.map((r) => r.activity.name).join(", ")}</caption>
          <colgroup>
            <col className="w-40" />
            {records.map((r) => (
              <col key={r.activity.id} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-line align-top">
              <td className="sticky left-0 z-10 bg-surface p-3" />
              {records.map((r) => {
                const primary = primaryCategory(r);
                return (
                  <th key={r.activity.id} scope="col" className="space-y-2 p-3 align-top">
                    {primary ? <CategoryChip name={primary.name} colorKey={primary.colorKey} /> : null}
                    <Link href={`/s/${schoolSlug}/activities/${r.activity.slug}`} className="block text-base font-semibold text-brand hover:underline">
                      {r.activity.name}
                    </Link>
                    <LastYearPill profile={r.profile} />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-line align-top last:border-0">
                <th scope="row" className="sticky left-0 z-10 bg-surface p-3 font-semibold text-ink-muted">
                  {row.label}
                </th>
                {row.cells.map((cell, i) => (
                  <td key={records[i]!.activity.id} className="p-3">
                    <ul className="space-y-1">
                      {cell.map((line, j) => (
                        <li key={j} className={line === NOT_PROVIDED ? "italic text-ink-muted" : j === 0 ? "" : "text-ink-muted"}>
                          {line}
                        </li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
