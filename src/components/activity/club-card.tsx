import clsx from "clsx";

const BOX = "min-w-0 rounded-2xl bg-surface shadow-[0_1px_2px_rgba(20,33,61,0.06),0_6px_20px_rgba(20,33,61,0.05)]";

/** A white section of the club page. `size="side"` is for the narrow column. */
export function ClubCard({
  id,
  title,
  size = "main",
  className,
  children,
}: {
  id: string;
  title: string;
  size?: "main" | "side";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={clsx(BOX, "p-5", size === "main" ? "sm:p-6.5" : "sm:p-5.5", className)}>
      <h2
        id={id}
        className={clsx("mb-4 border-b-2 border-club leading-tight font-semibold", size === "main" ? "pb-3 text-[1.4375rem]" : "pb-2.5 text-[1.1875rem]")}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The same white box, for a section that draws its own top. */
export function ClubBox({ labelledBy, className, children }: { labelledBy: string; className?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={labelledBy} className={clsx(BOX, "overflow-hidden", className)}>
      {children}
    </section>
  );
}
