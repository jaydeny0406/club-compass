import type { Metadata } from "next";
import { requireMembership } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/permissions/roles";
import { EmailText } from "@/components/ui/email-text";
import { cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage({ params }: PageProps<"/s/[schoolSlug]/account">) {
  const { schoolSlug } = await params;
  const { user, school, role } = await requireMembership(schoolSlug);
  const rows: [string, React.ReactNode][] = [
    ["Email", <EmailText key="email">{user.email}</EmailText>],
    ["School", school.name],
    ["Role", ROLE_LABEL[role]],
  ];
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Account</h1>
      <dl className={`${cardClass} divide-y divide-line`}>
        {rows.map(([term, value]) => (
          <div key={term} className="flex justify-between gap-4 px-5 py-3">
            <dt className="text-ink-muted">{term}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2 text-sm text-ink-muted">
        <p>Club Compass stores your name and school email. The activities you save and your calendar are private: nobody else can see them, not even an administrator.</p>
        {role === "STUDENT" ? (
          <p>
            When you press “I’m interested” on a club’s page, that club’s teachers and your school’s administrators can see what you send: your name, school
            email, grade, student ID number, and whether you’re new to the club. If you change your mind, press “No longer interested” on the club’s page.
            Then they only see your name, your email and the date.
          </p>
        ) : null}
      </div>
    </div>
  );
}
