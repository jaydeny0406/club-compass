"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link } from "@/components/ui/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { bannerButtonClass, buttonClass } from "@/components/ui/styles";

export const MAX_COMPARE = 4;
export const MIN_COMPARE = 2;

type Selected = { id: string; name: string };
type CompareState = {
  selected: Selected[];
  toggle: (item: Selected) => void;
  clear: () => void;
  notice: string | null;
};

const CompareContext = createContext<CompareState | null>(null);

/** Remembers which activities are picked for comparison (this browser tab only). */
export function CompareProvider({ schoolSlug, children }: { schoolSlug: string; children: React.ReactNode }) {
  const storageKey = `club-compass:compare:${schoolSlug}`;
  const [selected, setSelected] = useState<Selected[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring browser-only storage after hydration
      if (raw) setSelected(JSON.parse(raw) as Selected[]);
    } catch {
      // Storage unavailable (private mode): selection simply isn't remembered.
    }
  }, [storageKey]);

  const persist = useCallback(
    (next: Selected[]) => {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    },
    [storageKey],
  );

  const toggle = useCallback(
    (item: Selected) => {
      setSelected((current) => {
        if (current.some((s) => s.id === item.id)) {
          setNotice(null);
          return persist(current.filter((s) => s.id !== item.id));
        }
        if (current.length >= MAX_COMPARE) {
          setNotice(`You can compare up to ${MAX_COMPARE} activities at a time.`);
          return current;
        }
        setNotice(null);
        return persist([...current, item]);
      });
    },
    [persist],
  );

  const clear = useCallback(() => {
    setNotice(null);
    setSelected(persist([]));
  }, [persist]);

  const value = useMemo(() => ({ selected, toggle, clear, notice }), [selected, toggle, clear, notice]);
  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

function useCompare(): CompareState {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error("CompareProvider is missing");
  return ctx;
}

/** "Compare" checkbox on an activity card, or as a button on the club page's colored banner. */
export function CompareToggle({ id, name, onBanner = false }: { id: string; name: string; onBanner?: boolean }) {
  const { selected, toggle } = useCompare();
  const checked = selected.some((s) => s.id === id);
  if (onBanner) {
    return (
      <label className={bannerButtonClass("outline", "relative cursor-pointer has-[:checked]:bg-white/20 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white")}>
        <input type="checkbox" checked={checked} onChange={() => toggle({ id, name })} className="absolute inset-0 size-full cursor-pointer opacity-0" />
        <Icon name={checked ? "check" : "compare"} />
        Compare<span className="sr-only"> {name}</span>
      </label>
    );
  }
  return (
    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
      <input type="checkbox" checked={checked} onChange={() => toggle({ id, name })} className="size-4 accent-[var(--color-brand)]" />
      Compare<span className="sr-only"> {name}</span>
    </label>
  );
}

export function compareHref(schoolSlug: string, ids: string[]): string {
  return `/s/${schoolSlug}/compare?ids=${ids.join(",")}`;
}

/** Sticky bar showing the current comparison picks. Hidden on the compare page itself. */
export function CompareTray({ schoolSlug }: { schoolSlug: string }) {
  const { selected, toggle, clear, notice } = useCompare();
  const pathname = usePathname();
  if (selected.length === 0 || pathname.startsWith(`/s/${schoolSlug}/compare`)) return null;
  const ready = selected.length >= MIN_COMPARE;
  return (
    <aside
      id="compare-tray"
      aria-label="Activities to compare"
      className="sticky bottom-0 z-20 border-t border-line bg-surface/95 px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
        <p className="shrink-0 text-sm font-semibold">
          Compare ({selected.length}/{MAX_COMPARE}):
        </p>
        {/* One row on phones and tablets, to swipe sideways: the bar must not take half of the screen. */}
        <ul className="-m-1.5 flex min-w-0 flex-1 basis-40 gap-2 overflow-x-auto p-1.5 whitespace-nowrap lg:flex-initial lg:basis-auto lg:flex-wrap lg:overflow-visible">
          {selected.map((s) => (
            <li key={s.id} className="shrink-0">
              <button type="button" onClick={() => toggle(s)} className={buttonClass("secondary", "sm")}>
                {s.name} <span aria-hidden="true">×</span>
                <span className="sr-only"> (remove from comparison)</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={clear} className={buttonClass("ghost", "sm")}>
            Clear
          </button>
          {ready ? (
            <Link href={compareHref(schoolSlug, selected.map((s) => s.id))} className={buttonClass("primary", "sm")}>
              Compare {selected.length} activities
            </Link>
          ) : (
            <span className="text-sm text-ink-muted">Pick at least {MIN_COMPARE} to compare</span>
          )}
        </div>
        {notice ? (
          <p role="status" className="w-full text-sm font-medium text-warning-ink">
            {notice}
          </p>
        ) : null}
      </div>
    </aside>
  );
}
