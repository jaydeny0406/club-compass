"use client";
import { PageError } from "@/components/layout/page-error";

/** One page of a school failed. The menu around it still works. */
export default function SchoolErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-8 sm:py-14">
      <PageError retry={retry} />
    </div>
  );
}
