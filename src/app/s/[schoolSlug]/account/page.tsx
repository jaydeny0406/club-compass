import type { Metadata } from "next";
import { requireMembership } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/permissions/roles";
import { cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage({ params }: PageProps<"/s/[schoolSlug]/account">) {
  const { schoolSlug } = await params;
  const { user, school, role } = await requireMembership(schoolSlug);
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Account</h1>
      <dl className={`${cardClass} divide-y divide-line`}>
        {[
          ["Email", user.email],
          ["School", school.name],
          ["Role", ROLE_LABEL[role]],
        ].map(([term, value]) => (
          <div key={term} className="flex justify-between gap-4 px-5 py-3">
            <dt className="text-ink-muted">{term}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-ink-muted">
        Club Compass only stores your school email and name. Your saved plans and personal schedule are private to
        you. Staff and administrators can&apos;t see them.
      </p>
    </div>
  );
}
