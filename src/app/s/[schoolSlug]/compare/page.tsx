import type { Metadata } from "next";
import clsx from "clsx";
import { Link } from "@/components/ui/link";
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
  // Two clubs always fit. More of them only fit on a wide screen, and scroll sideways on others.
  const scrolls = records.length > 2;
  const row = "border-b border-line align-top max-md:grid max-md:grid-cols-[repeat(var(--clubs),minmax(0,1fr))]";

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

      {/* On a phone the question stands above the answers, so that two clubs fit next to each other.
          The roles are for that: browsers forget that something is a table once it is drawn differently. */}
      <div
        className={clsx(cardClass, "relative", scrolls ? "overflow-x-auto xl:overflow-clip" : "overflow-clip")}
        {...(scrolls ? { tabIndex: 0, role: "region", "aria-label": "Comparison table (scroll sideways for more)" } : {})}
      >
        <table
          role="table"
          className="w-full min-w-[calc(var(--clubs)*8.75rem)] table-fixed border-collapse text-left text-sm max-md:block md:min-w-[calc(10rem+var(--clubs)*15rem)]"
          style={{ "--clubs": records.length } as React.CSSProperties}
        >
          <caption className="sr-only">Comparison of {records.map((r) => r.activity.name).join(", ")}</caption>
          <colgroup>
            <col className="w-40" />
            {records.map((r) => (
              <col key={r.activity.id} />
            ))}
          </colgroup>
          <thead role="rowgroup" className="sticky top-0 z-20 bg-surface shadow-[0_1px_0_var(--color-line)] max-md:block">
            <tr role="row" className={row}>
              <td role="cell" className="sticky left-0 z-10 bg-surface p-3 max-md:hidden" />
              {records.map((r) => {
                const primary = primaryCategory(r);
                return (
                  <th key={r.activity.id} role="columnheader" scope="col" className="space-y-1 p-3 align-top">
                    {primary ? <CategoryChip name={primary.name} colorKey={primary.colorKey} /> : null}
                    <Link href={`/s/${schoolSlug}/activities/${r.activity.slug}`} className="block py-1 text-base font-semibold text-brand hover:underline">
                      {r.activity.name}
                    </Link>
                    <LastYearPill profile={r.profile} />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody role="rowgroup" className="max-md:block">
            {rows.map(({ key, label, cells }) => (
              <tr key={key} role="row" className={`${row} last:border-0`}>
                <th
                  role="rowheader"
                  scope="row"
                  className="sticky left-0 z-10 bg-surface p-3 font-semibold text-ink-muted max-md:col-span-full max-md:justify-self-start max-md:pb-0"
                >
                  {label}
                </th>
                {cells.map((cell, i) => (
                  <td key={records[i]!.activity.id} role="cell" className="p-3 break-words max-md:pt-1">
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
