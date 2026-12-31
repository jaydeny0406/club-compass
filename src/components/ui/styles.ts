import clsx from "clsx";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm";

/** Shared button classes so links and buttons look identical. Large touch targets by default. */
export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return clsx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    size === "md" ? "min-h-11 px-4 text-sm" : "min-h-9 px-3 text-sm",
    variant === "primary" && "bg-brand text-white hover:bg-brand-strong",
    variant === "secondary" && "border border-line bg-surface text-ink hover:bg-brand-soft",
    variant === "ghost" && "text-brand hover:bg-brand-soft",
    variant === "danger" && "border border-danger/30 bg-danger-soft text-danger-ink hover:bg-danger hover:text-white",
    extra,
  );
}

/** Buttons on the club page's colored banner: a white one, and one with only a white outline. */
export function bannerButtonClass(look: "filled" | "outline", extra?: string) {
  return clsx(
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-[0.625rem] px-4 text-[0.9375rem] font-semibold transition-colors disabled:cursor-not-allowed",
    look === "filled" ? "bg-white text-club-deep hover:bg-club-tint" : "border-[1.5px] border-white/65 text-white hover:bg-white/15",
    extra,
  );
}

/** Wide buttons in the club page's join box, in the club's own color. */
export function clubButtonClass(look: "filled" | "outline") {
  return clsx(
    "flex min-h-12 w-full items-center justify-center gap-2 rounded-[0.625rem] px-4 py-2.5 text-center text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    look === "filled" ? "bg-club text-white hover:bg-club-deep" : "border-[1.5px] border-club text-club-deep hover:bg-club-tint",
  );
}

export const inputClass =
  "block w-full min-h-11 rounded-lg border border-line bg-surface px-3 py-2 text-base text-ink shadow-sm placeholder:text-ink-muted/70 focus:border-brand aria-[invalid=true]:border-danger";

export const cardClass = "rounded-[var(--radius-card)] border border-line bg-surface shadow-sm";
