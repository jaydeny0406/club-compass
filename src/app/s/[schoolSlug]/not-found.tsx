import { ExploreLink } from "@/components/layout/explore-link";

export default function SchoolNotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-8 sm:py-14">
      <h1 className="text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="text-ink-muted">The address may be wrong, the club may not be on Club Compass anymore, or you may not have access to it.</p>
      <ExploreLink />
    </div>
  );
}
