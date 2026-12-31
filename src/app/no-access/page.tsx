import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { getCurrentUser } from "@/lib/auth/session";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { EmailText } from "@/components/ui/email-text";
import { buttonClass, cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "No access" };

export default async function NoAccessPage() {
  const user = await getCurrentUser();
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-12">
      <section className={`${cardClass} space-y-4 p-6`}>
        <h1 className="text-2xl font-bold">Club Compass isn&apos;t set up for this account</h1>
        <p className="text-ink-muted">
          {user?.email ? (
            <>
              You&apos;re signed in as{" "}
              <strong className="text-ink">
                <EmailText>{user.email}</EmailText>
              </strong>
              .{" "}
            </>
          ) : null}
          Sign in with your school Google account. If you used your school account and still see this, ask your
          school&apos;s Club Compass administrator for access.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/login" className={buttonClass("primary")}>
            Try another account
          </Link>
          {user ? <SignOutButton /> : null}
        </div>
      </section>
    </main>
  );
}
