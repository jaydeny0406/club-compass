import { Link } from "@/components/ui/link";
import { requireMembership } from "@/lib/auth/session";
import { canAccessArea, ROLE_LABEL, roleHomePath } from "@/lib/permissions/roles";
import { LoadingBar } from "@/components/layout/loading-bar";
import { SchoolNav, type NavItem } from "@/components/layout/school-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { CompareProvider, CompareTray } from "@/features/compare/compare-selection";

export default async function SchoolLayout({ children, params }: LayoutProps<"/s/[schoolSlug]">) {
  const { schoolSlug } = await params;
  const { school, role } = await requireMembership(schoolSlug);
  const base = `/s/${school.slug}`;

  const nav: NavItem[] = [
    { href: `${base}/explore`, label: "Explore" },
    { href: `${base}/saved`, label: "Saved Activities" },
    { href: `${base}/calendar`, label: "Calendar" },
  ];
  if (canAccessArea(role, "staff")) nav.push({ href: `${base}/staff/activities`, label: "My Activities" });
  if (canAccessArea(role, "admin")) nav.push({ href: `${base}/admin`, label: "Admin" });
  nav.push({ href: `${base}/account`, label: "Account" });

  return (
    <CompareProvider schoolSlug={school.slug}>
    <LoadingBar />
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-3">
            <Link href={roleHomePath(school.slug, role)} className="flex flex-col leading-tight">
              <span className="text-xs font-semibold uppercase tracking-wide text-brand">Club Compass</span>
              <span className="font-semibold">{school.name}</span>
            </Link>
            <div className="flex shrink-0 items-center gap-1 lg:hidden">
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-strong">{ROLE_LABEL[role]}</span>
              <SignOutButton />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SchoolNav items={nav} />
            <span className="hidden rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-strong lg:inline">
              {ROLE_LABEL[role]}
            </span>
            <SignOutButton className="hidden lg:block" />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        {children}
      </main>
      <CompareTray schoolSlug={school.slug} />
    </div>
    </CompareProvider>
  );
}
