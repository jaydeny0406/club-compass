import clsx from "clsx";

type Tone = "info" | "success" | "warning" | "danger";

const toneClass: Record<Tone, string> = {
  info: "border-brand/20 bg-brand-soft text-brand-strong",
  success: "border-success/30 bg-success-soft text-success-ink",
  warning: "border-warning/30 bg-warning-soft text-warning-ink",
  danger: "border-danger/30 bg-danger-soft text-danger-ink",
};

const toneIcon: Record<Tone, string> = { info: "ℹ", success: "✓", warning: "!", danger: "✕" };

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={clsx("flex gap-3 rounded-lg border px-4 py-3 text-sm", toneClass[tone], className)}
    >
      <span aria-hidden="true" className="font-bold">
        {toneIcon[tone]}
      </span>
      <div className="min-w-0 space-y-1 break-words">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div>{children}</div> : null}
      </div>
    </div>
  );
}
