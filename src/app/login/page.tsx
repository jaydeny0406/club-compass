import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { redirect } from "next/navigation";
import { passwordLoginEnabled } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/permissions/roles";
import { GoogleSignInButton } from "@/features/auth/google-button";
import { DevPasswordForm } from "@/features/auth/password-form";
import { Notice } from "@/components/ui/notice";
import { cardClass } from "@/components/ui/styles";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  auth: "We couldn't finish signing you in. Please try again.",
  claim: "You're signed in, but we couldn't check your school access. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null) ?? undefined;
  const errorKey = typeof params.error === "string" ? params.error : null;

  if (await getCurrentUser()) redirect(next ?? "/");

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-12">
      <div className="space-y-2 text-center">
        <Link href="/" className="text-sm font-semibold uppercase tracking-wide text-brand">
          Club Compass
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
        <p className="text-ink-muted">Use your school Google account. Students and staff use the same button.</p>
      </div>

      {errorKey && ERRORS[errorKey] ? <Notice tone="danger">{ERRORS[errorKey]}</Notice> : null}
      {next?.includes("/invite/") ? (
        <Notice tone="info" title="You’re invited to edit your club’s page">
          Sign in with the school account the invitation was sent to.
        </Notice>
      ) : null}

      <section className={`${cardClass} space-y-5 p-6`} aria-label="Sign-in options">
        <GoogleSignInButton next={next} />
        {passwordLoginEnabled ? (
          <details className="rounded-lg border border-dashed border-line p-4">
            <summary className="cursor-pointer text-sm font-medium text-ink-muted">Local test accounts</summary>
            <div className="mt-4">
              <DevPasswordForm next={next} />
            </div>
          </details>
        ) : null}
      </section>
    </main>
  );
}
