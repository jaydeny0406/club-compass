"use client";
import { useEffect, useRef, type FocusEvent, type ReactNode } from "react";

/**
 * A button disappears when it has done its job, and a finished card moves to another group. Someone
 * using the keyboard then goes on with the card that took its place, not from the top of the page.
 */
export function KeepFocus({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const place = useRef<{ group: string; index: number } | null>(null);

  function remember(event: FocusEvent) {
    const card = event.target.closest("article");
    const group = card?.closest("details");
    place.current = card && group ? { group: group.id, index: [...group.querySelectorAll("article")].indexOf(card) } : null;
  }

  // Runs after every change to the cards.
  useEffect(() => {
    if (!place.current || document.activeElement !== document.body) return;
    const headings = document.getElementById(place.current.group)?.querySelectorAll<HTMLElement>("article h3") ?? [];
    const next = headings[Math.min(place.current.index, headings.length - 1)] ?? root.current?.querySelector<HTMLElement>("#publish");
    next?.focus({ preventScroll: true });
  });

  return (
    <div ref={root} onFocus={remember} className="space-y-6">
      {children}
    </div>
  );
}
