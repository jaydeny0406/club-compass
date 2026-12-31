import { Link } from "@/components/ui/link";

/** The top of every administrators' tool: the way back, its name, what it is for, and its main buttons. */
export function ToolHeader({ schoolSlug, title, intro, children }: { schoolSlug: string; title: string; intro?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="max-w-2xl space-y-1">
        <Link href={`/s/${schoolSlug}/admin`} className="text-sm font-semibold text-brand">
          ← Admin
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {intro ? <p className="text-ink-muted">{intro}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}
