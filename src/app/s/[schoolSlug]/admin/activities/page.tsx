import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { CategoryChip, StatusBadge } from "@/components/activity/badges";
import { SearchForm } from "@/components/forms/search-form";
import { EmailText } from "@/components/ui/email-text";
import { Notice } from "@/components/ui/notice";
import { Cell, Row, RowTitle, StackTable } from "@/components/ui/stack-table";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { listSchoolActivities, loadCurrentYear, type ActivitySummary } from "@/features/activities/queries";
import { ADMIN_FILTERS, adminFilterHref, findAdminFilter } from "@/features/admin/activity-filters";
import { RemindButton, type Sender } from "@/features/admin/message-buttons";
import { loadMyName } from "@/features/admin/queries";
import { ToolHeader } from "@/features/admin/tool-header";
import { findUnfinishedImport } from "@/features/import/queries";
import { containsWords } from "@/lib/activities/directory";
import { formatDate } from "@/lib/activities/format";
import { requireArea } from "@/lib/auth/session";
import { oneLine } from "@/lib/validation/fields";

export const metadata: Metadata = { title: "All clubs" };

const teacherEmails = (clubs: ActivitySummary[]) => [...new Set(clubs.flatMap((c) => [...c.maintainers, ...c.waitingEditors].map((t) => t.email)).filter(Boolean))];

export default async function AllClubsPage({ params, searchParams }: PageProps<"/s/[schoolSlug]/admin/activities">) {
  const { schoolSlug } = await params;
  const { show, q, deleted } = await searchParams;
  const { school, user } = await requireArea(schoolSlug, "admin");
  const [everything, unfinished, year, myName] = await Promise.all([
    listSchoolActivities(school.id),
    findUnfinishedImport(school.id),
    loadCurrentYear(school.id),
    loadMyName(user),
  ]);
  // Clubs of an unfinished import are drafts that only the import screen shows.
  const clubs = everything.filter((c) => !c.inOpenImport);
  const inImport = everything.length - clubs.length;
  const filter = findAdminFilter(show);
  const search = oneLine(q).slice(0, 100);
  const found = clubs.filter((c) => containsWords([c.name, ...c.maintainers.flatMap((t) => [t.name, t.email]), ...c.waitingEditors.map((t) => t.email)], search));
  const rows = found.filter(filter.matches);
  const filters = ADMIN_FILTERS.map((f) => ({ ...f, count: found.filter(f.matches).length })).filter(
    (f) => f.key === "all" || f.key === filter.key || (f.count > 0 && !f.linkOnly),
  );

  const base = `/s/${schoolSlug}`;
  const list = `${base}/admin/activities`;
  const withSearch = (key: string) => {
    const href = adminFilterHref(schoolSlug, key);
    return search ? `${href}${href.includes("?") ? "&" : "?"}q=${encodeURIComponent(search)}` : href;
  };
  const sender: Sender = { schoolSlug, school: school.name, timeZone: school.timezone, name: myName };
  const reminding = filter.key === "unchecked" && year !== null;
  const toRemind = reminding ? teacherEmails(rows) : [];

  return (
    <div className="space-y-5">
      <ToolHeader schoolSlug={schoolSlug} title="All clubs">
        <Link href={`${base}/admin/history`} className={buttonClass("ghost")}>
          History
        </Link>
        <Link href={`${base}/admin/import`} className={buttonClass("secondary")}>
          Import clubs
        </Link>
        <Link href={`${base}/staff/activities/new`} className={buttonClass("primary")}>
          Add a club
        </Link>
      </ToolHeader>

      {deleted ? <Notice tone="success">The club is deleted.</Notice> : null}
      {unfinished && inImport > 0 ? (
        <Notice tone="info">
          {inImport} {inImport === 1 ? "club is" : "clubs are"} waiting in an import and not in this list yet.{" "}
          <Link href={`${base}/admin/import/${unfinished.id}`} className="font-semibold underline">
            Continue the import
          </Link>
        </Notice>
      ) : null}

      <SearchForm action={list} label="Search by club or teacher" value={search} keep={filter.key === "all" ? {} : { show: filter.key }} />
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link key={f.key} href={withSearch(f.key)} aria-current={f.key === filter.key ? "page" : undefined} className={buttonClass(f.key === filter.key ? "primary" : "secondary", "sm")}>
            {f.label} ({f.count})
          </Link>
        ))}
      </nav>

      {reminding && rows.length > 0 ? (
        <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-5 py-4`}>
          <p className="max-w-2xl text-ink-muted">Students still see these pages, but nobody has confirmed them for {year.label}. Ask the teachers to look at them.</p>
          {toRemind.length > 0 ? <RemindButton sender={sender} year={year.label} emails={toRemind} /> : null}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <p className={`${cardClass} px-5 py-6 text-center text-ink-muted`}>
          {search ? `Nothing found for “${search}”. ` : clubs.length === 0 ? "No clubs yet. Add one, or import your school’s list." : "No clubs in this group."}
          {search ? (
            <Link href={adminFilterHref(schoolSlug, filter.key)} className="font-semibold text-brand underline">
              Clear the search
            </Link>
          ) : null}
        </p>
      ) : (
        <StackTable caption="Clubs, their teachers and their status" columns={["Club", "Teachers", "Status", "Last updated", "Checked", "Actions"]}>
          {rows.map((c) => {
            const edit = `${base}/staff/activities/${c.id}/edit?step=1`;
            const emails = teacherEmails([c]);
            return (
              <Row key={c.id}>
                <RowTitle>
                  <span className="block text-base font-semibold">{c.name}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
                    {c.typeName}
                    {c.primaryCategory ? <CategoryChip name={c.primaryCategory.name} colorKey={c.primaryCategory.colorKey} /> : null}
                  </span>
                </RowTitle>
                <Cell label="Teachers">
                  <Teachers club={c} timeZone={school.timezone} />
                </Cell>
                <Cell label="Status">
                  <StatusBadge status={c.status} />
                  {c.interested > 0 ? (
                    <Link href={`${base}/staff/activities/${c.id}/interested`} className="mt-1.5 block font-semibold whitespace-nowrap text-brand underline underline-offset-2">
                      {c.interested} interested<span className="sr-only"> in {c.name}</span>
                    </Link>
                  ) : null}
                </Cell>
                <Cell label="Last updated">
                  <span className="whitespace-nowrap">{formatDate(c.updatedAt, school.timezone)}</span>
                </Cell>
                <Cell label="Checked">
                  <span className="whitespace-nowrap">{c.lastVerifiedAt && !c.unchecked ? formatDate(c.lastVerifiedAt, school.timezone) : "Not yet"}</span>
                </Cell>
                <Cell>
                  <div className="flex flex-wrap gap-2 md:flex-nowrap">
                    {c.maintainers.length + c.waitingEditors.length === 0 && filter.key === "unassigned" ? (
                      <Link href={edit} className={buttonClass("primary", "sm")}>
                        Add a teacher <span className="sr-only">to {c.name}</span>
                      </Link>
                    ) : (
                      <Link href={`${base}/staff/activities/${c.id}/preview`} className={buttonClass(c.status === "SUBMITTED" ? "primary" : "secondary", "sm")}>
                        {c.status === "SUBMITTED" ? "Review" : "View"} <span className="sr-only">{c.name}</span>
                      </Link>
                    )}
                    {reminding && emails.length > 0 ? <RemindButton sender={sender} year={year.label} emails={emails} club={{ id: c.id, name: c.name }} /> : null}
                    <Link href={edit} className={buttonClass("ghost", "sm")}>
                      Edit <span className="sr-only">{c.name}</span>
                    </Link>
                  </div>
                </Cell>
              </Row>
            );
          })}
        </StackTable>
      )}
    </div>
  );
}

function Teachers({ club, timeZone }: { club: ActivitySummary; timeZone: string }) {
  if (club.maintainers.length + club.waitingEditors.length === 0) {
    return club.status === "INACTIVE" ? <span className="text-ink-muted">None</span> : <span className="font-semibold text-warning">No teacher yet</span>;
  }
  return (
    <ul className="space-y-1">
      {club.maintainers.map((t) => (
        <li key={t.email} className="break-words">
          {t.name}
        </li>
      ))}
      {club.waitingEditors.map((t) => (
        <li key={t.email}>
          <EmailText>{t.email}</EmailText>
          <span className="block text-sm text-ink-muted">{t.invitedAt ? `Invited ${formatDate(t.invitedAt, timeZone)}` : "Not invited yet"}</span>
        </li>
      ))}
    </ul>
  );
}
