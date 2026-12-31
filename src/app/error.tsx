"use client";
import { PageError } from "@/components/layout/page-error";

/** Pages outside a school, and a school whose menu can't load either (then the database is usually off). */
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main id="main" className="mx-auto flex min-h-[60dvh] max-w-lg flex-col justify-center px-5 py-12">
      <PageError retry={retry} />
    </main>
  );
}
