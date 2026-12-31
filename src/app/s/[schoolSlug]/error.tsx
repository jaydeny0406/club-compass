"use client";
import { PageError, type PageErrorProps } from "@/components/layout/page-error";

/** One page of a school failed. The menu around it still works. */
export default function SchoolErrorPage(props: PageErrorProps) {
  return (
    <div className="mx-auto max-w-lg py-8 sm:py-14">
      <PageError {...props} />
    </div>
  );
}
