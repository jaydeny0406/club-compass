"use client";
import { useEffect, useRef } from "react";
import { Notice } from "./notice";

/**
 * What came of pressing a button. When it didn't work, the message scrolls into view: the button may
 * be far down a long list. When it did work, the list itself shows it, and nobody loses their place.
 */
export function ActionNotice({ note, className }: { note: { ok: boolean; message?: string } | null; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (note && !note.ok) box.current?.scrollIntoView({ block: "nearest" });
  }, [note]);
  if (!note?.message) return null;
  return (
    <div ref={box} className={`scroll-my-4 ${className ?? ""}`}>
      <Notice tone={note.ok ? "success" : "danger"}>{note.message}</Notice>
    </div>
  );
}
