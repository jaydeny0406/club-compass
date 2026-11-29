"use client";
import { useActionState } from "react";
import { signInWithPasswordAction, type PasswordSignInState } from "./actions";
import { buttonClass, inputClass } from "@/components/ui/styles";

export function DevPasswordForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<PasswordSignInState, FormData>(signInWithPasswordAction, {});
  return (
    <form action={action} className="space-y-3" aria-describedby="dev-login-help">
      <p id="dev-login-help" className="text-xs text-ink-muted">
        Local development only. Uses the test accounts from <code>npm run db:seed-users</code>.
      </p>
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          Test account email
        </label>
        <input id="email" name="email" type="email" autoComplete="username" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">
          Password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={buttonClass("secondary", "md", "w-full")}>
        {pending ? "Signing in…" : "Sign in with test account"}
      </button>
    </form>
  );
}
