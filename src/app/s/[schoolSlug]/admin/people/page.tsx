import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { SearchForm } from "@/components/forms/search-form";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { InviteAllButton, type Sender } from "@/features/admin/message-buttons";
import { StaffList, StudentList, WaitingList } from "@/features/admin/people-lists";
import { countPeople, loadMyName, loadStaff, loadStudents, loadWaitingTeachers, STUDENTS_PER_PAGE, type StaffMember, type WaitingTeacher } from "@/features/admin/queries";
import { ToolHeader } from "@/features/admin/tool-header";
import { requireArea } from "@/lib/auth/session";
import { oneLine } from "@/lib/validation/fields";

export const metadata: Metadata = { title: "People" };

/** The clubs that nobody else can edit, for the question before someone's access is turned off. */
function withAlone(staff: StaffMember[], waiting: WaitingTeacher[]) {
  return staff.map((person) => {
    const others = [...staff.filter((s) => s.isActive && s.userId !== person.userId), ...waiting];
    return { ...person, alone: person.clubs.filter((club) => !others.some((o) => o.clubs.some((c) => c.id === club.id))).map((c) => c.name) };
  });
}

export default async function PeoplePage({ params, searchParams }: PageProps<"/s/[schoolSlug]/admin/people">) {
  const { schoolSlug } = await params;
  const { show, q, page } = await searchParams;
  const { school, user } = await requireArea(schoolSlug, "admin");
  const list = show === "waiting" || show === "students" ? show : "staff";
  const search = oneLine(q).slice(0, 100);
  const pageNumber = Math.max(1, Math.floor(Number(page)) || 1);
  const [count, waiting, staff, found, myName] = await Promise.all([
    countPeople(school.id),
    loadWaitingTeachers(school.id),
    list === "staff" ? loadStaff(school.id) : [],
    list === "students" ? loadStudents(school.id, search, pageNumber) : null,
    loadMyName(user),
  ]);
  const here = `/s/${schoolSlug}/admin/people`;
  const sender: Sender = { schoolSlug, school: school.name, timeZone: school.timezone, name: myName };
  const lists = [
    { key: "staff", label: "Teachers and admins", count: count.staff },
    { key: "waiting", label: "Not signed in yet", count: waiting.length },
    { key: "students", label: "Students", count: count.students },
  ];

  return (
    <div className="space-y-5">
      <ToolHeader schoolSlug={schoolSlug} title="People" intro="Everyone joins by signing in with their school Google account, so there is nobody to add here.">
        {list === "waiting" && waiting.length > 1 ? <InviteAllButton sender={sender} emails={waiting.map((t) => t.email)} /> : null}
      </ToolHeader>
      <nav aria-label="Lists of people" className="flex flex-wrap gap-2">
        {lists.map((l) => (
          <Link key={l.key} href={l.key === "staff" ? here : `${here}?show=${l.key}`} aria-current={l.key === list ? "page" : undefined} className={buttonClass(l.key === list ? "primary" : "secondary", "sm")}>
            {l.label} ({l.count})
          </Link>
        ))}
      </nav>

      {list === "staff" ? (
        <>
          <p className="text-ink-muted">To give someone a club, open the club and add their school email under “Who can edit”.</p>
          <StaffList schoolSlug={schoolSlug} staff={withAlone(staff, waiting)} myId={user.id} />
        </>
      ) : null}

      {list === "waiting" ? (
        waiting.length > 0 ? (
          <>
            <p className="text-ink-muted">These teachers can edit their clubs as soon as they sign in for the first time. The site doesn’t send emails: it writes them, and you send them from your own.</p>
            <WaitingList sender={sender} teachers={waiting} />
          </>
        ) : (
          <p className={`${cardClass} px-5 py-6 text-center text-ink-muted`}>Every teacher who has a club has signed in.</p>
        )
      ) : null}

      {found ? (
        <>
          <SearchForm action={here} label="Search by name or email" value={search} keep={{ show: "students" }} />
          {found.students.length > 0 ? (
            <StudentList schoolSlug={schoolSlug} students={found.students} />
          ) : (
            <p className={`${cardClass} px-5 py-6 text-center text-ink-muted`}>
              {search ? `Nobody found for “${search}”.` : pageNumber > 1 ? "No more students." : "No student has signed in yet."}
            </p>
          )}
          <Pages page={pageNumber} pages={Math.ceil(found.total / STUDENTS_PER_PAGE)} href={(n) => `${here}?${new URLSearchParams({ show: "students", ...(search && { q: search }), page: String(n) })}`} />
        </>
      ) : null}
    </div>
  );
}

function Pages({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-4">
      {page > 1 ? (
        <Link href={href(page - 1)} className={buttonClass("secondary", "sm")}>
          Back
        </Link>
      ) : null}
      <span className="text-ink-muted">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={buttonClass("secondary", "sm")}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}
