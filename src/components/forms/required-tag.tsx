/** A clear tag next to questions that must be answered. */
export function RequiredTag({ children = "Required to publish" }: { children?: string }) {
  return (
    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-accent-strong px-2.5 py-0.5 align-middle text-sm font-bold text-white">
      <span aria-hidden="true">★</span>
      {children}
    </span>
  );
}
