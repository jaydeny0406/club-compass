import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { listSchoolActivities, loadCurrentYear } from "@/features/activities/queries";
import { adminFilterHref } from "@/features/admin/activity-filters";
import { adminTodos } from "@/features/admin/todo";
import { findUnfinishedImport } from "@/features/import/queries";
import { loadSchoolHours } from "@/features/school-hours/queries";
import { requireArea } from "@/lib/auth/session";
import { todayInZone } from "@/lib/dates/zoned";

export const metadata: Metadata = { title: "Admin" };

const TOOLS: { path: string; icon: IconName; title: string; text: string }[] = [
  { path: "activities", icon: "compass", title: "All clubs", text: "Find a club to review or change it, or add one." },
  { path: "people", icon: "team", title: "People", text: "Teachers, administrators and students." },
  { path: "import", icon: "download", title: "Import clubs", text: "Fill in club pages from your school’s document." },
  { path: "school-hours", icon: "clock", title: "School hours", text: "The school day and days off, for every calendar." },
  { path: "categories", icon: "palette", title: "Categories", text: "The categories and formats a club can have." },
  { path: "school-year", icon: "calendar", title: "School year", text: "First and last day, the next year, and settings." },
];
const TEXT_LINK = "font-semibold text-brand underline underline-offset-2";

export default async function AdminHome({ params }: PageProps<"/s/[schoolSlug]/admin">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const [everything, year, unfinishedImport, hours] = await Promise.all([
    listSchoolActivities(school.id),
    loadCurrentYear(school.id),
    findUnfinishedImport(school.id),
    loadSchoolHours(school.id),
  ]);
  const clubs = everything.filter((a) => !a.inOpenImport);
  const todos = adminTodos({ schoolSlug, clubs, year, today: todayInZone(school.timezone), unfinishedImport, hasSchoolHours: hours.length > 0 });
  const published = clubs.filter((c) => c.status === "PUBLISHED").length;
  const clubsLink = (key: string, text: string) => (
    <Link href={adminFilterHref(schoolSlug, key)} className={TEXT_LINK}>
      {text}
    </Link>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Admin</h1>
        <Link href={`/s/${schoolSlug}/admin/school-year`} className="py-1 font-semibold text-ink-muted underline-offset-4 hover:underline">
          {year ? `School year ${year.label}` : "No school year yet"}
        </Link>
      </div>

      <section aria-labelledby="attention" className="space-y-3">
        <h2 id="attention" className="text-xl font-bold">
          Needs your attention
        </h2>
        {todos.length > 0 ? (
          <ul className={`${cardClass} divide-y divide-line`}>
            {todos.map((todo) => (
              <li key={todo.key} className="flex items-center gap-3 px-4 py-2.5 sm:gap-4 sm:px-5">
                <span className="grid w-10 shrink-0 place-items-center text-2xl font-bold text-brand tabular-nums">{todo.count ?? <Icon name={todo.icon} />}</span>
                {/* Screen readers say "3 clubs without a teacher" and then the button. */}
                <span className="min-w-0 flex-1 break-words">{todo.text}</span>
                <Link href={todo.href} className={buttonClass("secondary", "md", "shrink-0")}>
                  {todo.action}
                  <span className="sr-only">: {todo.count === null ? todo.text : `${todo.count} ${todo.text}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`${cardClass} flex items-center gap-3 px-5 py-4 text-ink-muted`}>
            <Icon name="check" className="text-xl text-success" />
            Nothing needs your attention right now.
          </p>
        )}
        <p className="text-ink-muted">
          {clubsLink("all", `${clubs.length} ${clubs.length === 1 ? "club" : "clubs"}`)}: {clubsLink("published", `${published} published`)},{" "}
          {clubsLink("not-published", `${clubs.length - published} not published`)}
        </p>
      </section>

      <section aria-labelledby="tools" className="space-y-3">
        <h2 id="tools" className="text-xl font-bold">
          Tools
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => (
            <li key={tool.path}>
              <Link href={`/s/${schoolSlug}/admin/${tool.path}`} className={`${cardClass} flex h-full items-start gap-3.5 p-4 hover:border-brand sm:p-5`}>
                <span className="grid size-10.5 shrink-0 place-items-center rounded-xl bg-brand-soft text-xl text-brand">
                  <Icon name={tool.icon} />
                </span>
                <span>
                  <span className="block text-lg leading-snug font-semibold">{tool.title}</span>
                  <span className="block text-[0.9375rem] text-ink-muted">{tool.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
