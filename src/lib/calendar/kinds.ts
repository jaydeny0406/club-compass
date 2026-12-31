// The kinds of events on a student's calendar (docs/decisions/016-calendar.md).
import type { CategoryColorKey } from "@/lib/activities/catalog";
import type { Database } from "@/types/database";

export type EventKind = Database["public"]["Enums"]["personal_event_kind"];

/** Colors from globals.css, always shown with the kind's name. None of them is red: red is for overlaps. */
export const EVENT_KINDS: { value: EventKind; label: string; colorKey: CategoryColorKey }[] = [
  { value: "CLUB", label: "Club", colorKey: "stem" },
  { value: "SPORT", label: "Sport", colorKey: "athletics" },
  { value: "RECREATION", label: "Recreation", colorKey: "recreation" },
  { value: "WORK", label: "Work", colorKey: "writing" },
  { value: "VOLUNTEERING", label: "Volunteering", colorKey: "music" },
  { value: "FAMILY", label: "Family", colorKey: "academic" },
  { value: "OTHER", label: "Other", colorKey: "other" },
];

const kindOf = (kind: EventKind) => EVENT_KINDS.find((k) => k.value === kind)!;
export const kindLabel = (kind: EventKind) => kindOf(kind).label;

/** Gives an element the kind's colors: bg-(--kind) and bg-(--kind-soft). */
export function kindColors(kind: EventKind): Record<`--${string}`, string> {
  const { colorKey } = kindOf(kind);
  return { "--kind": `var(--color-cat-${colorKey})`, "--kind-soft": `var(--color-cat-${colorKey}-soft)` };
}
