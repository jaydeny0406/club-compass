"use client";
import { useTransition } from "react";
import { buttonClass } from "@/components/ui/styles";

export type PageErrorProps = { error: Error & { digest?: string }; retry: () => void };

/**
 * Shown instead of a page that failed. "Try again" asks the server for the page once more. The code is
 * the one next to the real reason in the server's log. Errors in the browser itself have none.
 */
export function PageError({ error, retry }: PageErrorProps) {
  const [pending, startTransition] = useTransition();
  return (
    <div role="alert" className="space-y-4">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-ink-muted">
        This page didn&apos;t load. Everything you saved before is still there. Wait a moment and try again. If it keeps happening, tell your school&apos;s
        Club Compass administrator{error.digest ? ` and give them this code: ${error.digest}` : null}.
      </p>
      <button type="button" disabled={pending} onClick={() => startTransition(() => retry())} className={buttonClass("primary")}>
        {pending ? "Trying…" : "Try again"}
      </button>
    </div>
  );
}
