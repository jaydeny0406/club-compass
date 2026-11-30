"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { EXPERIENCE_OPTIONS, JOIN_TYPE_OPTIONS, SEASON_OPTIONS, categoryClasses } from "@/lib/activities/catalog";
import { WEEKDAYS } from "@/lib/activities/schedule";
import {
  AVAILABILITY_OPTIONS,
  HOURS_OPTIONS,
  SORT_OPTIONS,
  STYLE_OPTIONS,
  TEAM_FILTER_OPTIONS,
  TIME_OF_DAY_OPTIONS,
  activeFilterCount,
  type ExploreQuery,
} from "@/lib/activities/directory";
import { buttonClass, inputClass } from "@/components/ui/styles";

type Option = { value: string; label: string };
export type CategoryOption = Option & { colorKey: string; count: number };

type Props = { query: ExploreQuery; categoryOptions: CategoryOption[]; typeOptions: Option[]; children?: React.ReactNode };

/**
 * Search box, category buttons, sort, and the filter panel. Changes update the URL, so results can
 * be shared. If the URL changes from elsewhere (a "Clear filters" link), the form resets to match.
 */
export function ExploreControls(props: Props) {
  const params = useSearchParams().toString();
  const applied = useRef(params);
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    if (params !== applied.current) {
      applied.current = params;
      setFormKey((k) => k + 1);
    }
  }, [params]);
  return <ControlsForm key={formKey} {...props} onApplied={(qs) => (applied.current = qs)} />;
}

function ControlsForm({ query, categoryOptions, typeOptions, children, onApplied }: Props & { onApplied: (qs: string) => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const filterCount = activeFilterCount(query);

  function apply() {
    if (!formRef.current) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(formRef.current)) {
      const v = String(value).trim();
      if (!v || (key === "sort" && v === "name")) continue;
      params.append(key, v);
    }
    const qs = params.toString();
    onApplied(qs);
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
  }, []);

  const checks = (name: string, options: Option[], selected: readonly (string | number)[]) => (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label
          key={o.value}
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:font-semibold"
        >
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.map(String).includes(o.value)} className="size-4 accent-[var(--color-brand)]" />
          {o.label}
        </label>
      ))}
    </div>
  );

  const group = (title: string, body: React.ReactNode) => (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{title}</legend>
      {body}
    </fieldset>
  );

  return (
    <form
      ref={formRef}
      role="search"
      aria-label="Search and filter activities"
      action={pathname}
      method="get"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onChange={(e) => {
        const name = (e.target as HTMLElement).getAttribute("name");
        // Ignore the search box (debounced) and controls inside the results (Compare checkboxes).
        if (!name || name === "q") return;
        apply();
      }}
      className="space-y-4"
      data-pending={pending ? "true" : undefined}
    >
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Browse by category</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {categoryOptions.map((c) => (
            <label
              key={c.value}
              className={clsx(
                "flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm font-semibold has-[:checked]:ring-2 has-[:checked]:ring-brand",
                categoryClasses(c.colorKey),
              )}
            >
              <span className="flex items-center gap-2">
                <input type="checkbox" name="category" value={c.value} defaultChecked={query.categories.includes(c.value)} className="size-4 accent-[var(--color-brand)]" />
                {c.label}
              </span>
              <span className="text-xs font-medium opacity-80">{c.count}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <label htmlFor="explore-q" className="block text-sm font-semibold">
            Search activities
          </label>
          <input
            id="explore-q"
            name="q"
            type="search"
            defaultValue={query.q}
            placeholder="Try “robots”, “writing” or “volunteer”"
            maxLength={100}
            className={inputClass}
            onChange={() => {
              if (searchTimer.current) clearTimeout(searchTimer.current);
              searchTimer.current = setTimeout(apply, 300);
            }}
          />
        </div>
        <div className="space-y-1 sm:w-56">
          <label htmlFor="explore-sort" className="block text-sm font-semibold">
            Sort by
          </label>
          <select id="explore-sort" name="sort" defaultValue={query.sort} className={inputClass}>
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className={buttonClass("secondary", "md", "lg:hidden")}
          aria-expanded={panelOpen}
          aria-controls="explore-filters"
          onClick={() => setPanelOpen((v) => !v)}
        >
          Filters{filterCount ? ` (${filterCount})` : ""}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[17rem_1fr] lg:items-start">
      <div
        id="explore-filters"
        className={clsx(
          "space-y-5 rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto",
          panelOpen ? "block" : "hidden lg:block",
        )}
      >
        <h2 className="text-base font-semibold">Filters</h2>
        {group("Type of activity", checks("type", typeOptions, query.types))}
        {group("Meets on", checks("day", WEEKDAYS.map((d) => ({ value: String(d.value), label: d.short })), query.days))}
        {group("Time of day", checks("time", TIME_OF_DAY_OPTIONS, query.times))}
        {group("Weekly time commitment", checks("hours", HOURS_OPTIONS, query.hours))}
        {group("Experience needed", checks("experience", EXPERIENCE_OPTIONS, query.experience))}
        {group("How to join", checks("join", JOIN_TYPE_OPTIONS, query.join))}
        {group("Can I join?", checks("open", AVAILABILITY_OPTIONS, query.availability))}
        {group("Season", checks("season", SEASON_OPTIONS, query.seasons))}
        {group("Individual or team", checks("format", TEAM_FILTER_OPTIONS, query.formats))}
        {group(
          "Other",
          <div className="flex flex-wrap gap-2">
            {checks("weekend", [{ value: "1", label: "Has weekend commitments" }], query.weekend ? ["1"] : [])}
            <select name="style" defaultValue={query.style ?? ""} aria-label="Competitive or not" className="min-h-10 rounded-lg border border-line bg-surface px-3 text-sm">
              <option value="">Competitive or not</option>
              {STYLE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>,
        )}
        <noscript>
          <button type="submit" className={buttonClass("primary")}>
            Apply filters
          </button>
        </noscript>
      </div>
      <div className="min-w-0">{children}</div>
      </div>
    </form>
  );
}
