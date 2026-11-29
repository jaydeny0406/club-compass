import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, getMyMemberships } from "@/lib/auth/session";
import { ROLE_LABEL, roleHomePath } from "@/lib/permissions/roles";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { buttonClass, cardClass } from "@/components/ui/styles";

export default async function HomePage() {
  const user = await getCurrentUser();
  const memberships = user ? (await getMyMemberships()).filter((m) => m.isActive) : [];
  if (user && memberships.length === 1) {
    const only = memberships[0]!;
    redirect(roleHomePath(only.schoolSlug, only.role));
  }

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <div className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">Club Compass</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Find the activities that fit you.</h1>
        <p className="text-lg text-ink-muted">
          One place to discover, compare, and realistically plan school clubs, sports, teams, and more, with
          information kept up to date by the staff who run them.
        </p>
      </div>

      {!user ? (
        <div>
          <Link href="/login" className={buttonClass("primary")}>
            Sign in with your school account
          </Link>
        </div>
      ) : memberships.length === 0 ? (
        <div className="space-y-3">
          <p>Your account isn&apos;t connected to a school yet.</p>
          <div className="flex gap-3">
            <Link href="/no-access" className={buttonClass("secondary")}>
              Why?
            </Link>
            <SignOutButton />
          </div>
        </div>
      ) : (
        <section aria-labelledby="your-schools" className="space-y-3">
          <h2 id="your-schools" className="text-lg font-semibold">
            Your schools
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {memberships.map((m) => (
              <li key={m.schoolId}>
                <Link href={roleHomePath(m.schoolSlug, m.role)} className={`${cardClass} block p-4 hover:border-brand`}>
                  <span className="block font-semibold">{m.schoolName}</span>
                  <span className="text-sm text-ink-muted">{ROLE_LABEL[m.role]}</span>
                </Link>
              </li>
            ))}
          </ul>
          <SignOutButton />
        </section>
      )}
    </main>
  );
}
