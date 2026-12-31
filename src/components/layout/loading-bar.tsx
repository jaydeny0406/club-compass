"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Pages that are quicker than this never show the bar. */
const WAIT_MS = 200;
/** In case the answer is the page that is already open (a link that leads back here). */
const GIVE_UP_MS = 15_000;

/** A thin line on top of the window while the next page is on its way. */
export function LoadingBar() {
  const address = `${usePathname()}?${useSearchParams()}`;
  return <Bar key={address} />;
}

function Bar() {
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const cancel = () => timers.splice(0).forEach(clearTimeout);
    const start = (event: Event) => {
      const next = new URL((event as CustomEvent<string>).detail, window.location.href);
      const isSamePage = next.pathname + next.search === window.location.pathname + window.location.search;
      cancel();
      // Always a moment later: Next calls this in the middle of its own update, which would hold the bar back.
      timers.push(setTimeout(() => setIsLoading(false), isSamePage ? 0 : GIVE_UP_MS));
      if (!isSamePage) timers.push(setTimeout(() => setIsLoading(true), WAIT_MS));
    };
    window.addEventListener("page-loading", start);
    return () => {
      cancel();
      window.removeEventListener("page-loading", start);
    };
  }, []);

  if (!isLoading) return null;
  return <div aria-hidden="true" data-testid="loading-bar" className="fixed inset-x-0 top-0 z-50 h-1 origin-left animate-loading bg-accent print:hidden" />;
}
