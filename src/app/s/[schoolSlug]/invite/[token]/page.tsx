import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { EmailText } from "@/components/ui/email-text";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { listMyActivities } from "@/features/activities/queries";
import { requireMembership } from "@/lib/auth/session";
import { canAccessArea } from "@/lib/permissions/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Invitation" };

/**
 * Where the private link in an invitation leads, after signing in. It only brings teachers to the right
 * place: what they can edit comes from the address they signed in with.
 */
export default async function InvitationPage({ params }: PageProps<"/s/[schoolSlug]/invite/[token]">) {
  const { schoolSlug, token } = await params;
  const { school, user, role } = await requireMembership(schoolSlug);
  const supabase = await createSupabaseServerClient();
  const { data: state, error } = await supabase.rpc("check_staff_invitation", { p_school_id: school.id, p_token: token.slice(0, 200) });
  if (error) throw new Error(error.message);
  const myActivities = `/s/${school.slug}/staff/activities`;
  if (state === "VALID") {
    const clubs = await listMyActivities(school.id, user.id);
    redirect(clubs.length === 1 ? `${myActivities}/${clubs[0]!.id}/edit?step=1&welcome=1` : `${myActivities}?welcome=1`);
  }

  const email = (
    <strong className="text-ink">
      <EmailText>{user.email}</EmailText>
    </strong>
  );
  return (
    <section className={`${cardClass} mx-auto max-w-lg space-y-4 p-6`}>
      {state === "EXPIRED" ? (
        <>
          <h1 className="text-2xl font-bold">This invitation has expired</h1>
          <p className="text-ink-muted">You don’t need it anymore: you’re signed in as {email}, and that is enough to edit your clubs.</p>
        </>
      ) : state === "OTHER_ACCOUNT" ? (
        <>
          <h1 className="text-2xl font-bold">This invitation is for another account</h1>
          <p className="text-ink-muted">
            You’re signed in as {email}. If the invitation was sent to you, sign out, open the link again, and sign in with the account it was sent to.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold">This invitation link doesn’t work</h1>
          <p className="text-ink-muted">Check that you opened the whole link, or ask your school’s Club Compass administrator for a new one. You’re signed in as {email}.</p>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {canAccessArea(role, "staff") ? (
          <Link href={myActivities} className={buttonClass(state === "OTHER_ACCOUNT" ? "secondary" : "primary")}>
            Go to My Activities
          </Link>
        ) : null}
        {state === "EXPIRED" ? null : <SignOutButton />}
      </div>
    </section>
  );
}
