"use client";
import { buttonClass } from "@/components/ui/styles";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="mx-auto flex min-h-[60dvh] max-w-lg flex-col justify-center gap-4 px-5 py-12">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-ink-muted">Nothing was lost. Please try again, and if it keeps happening, let your school&apos;s administrator know.</p>
      <button type="button" onClick={reset} className={buttonClass("primary", "md", "self-start")}>
        Try again
      </button>
    </main>
  );
}
