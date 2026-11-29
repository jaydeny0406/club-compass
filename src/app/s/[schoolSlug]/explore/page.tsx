import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Explore activities" };

export default async function ExplorePage({ params }: PageProps<"/s/[schoolSlug]/explore">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "student");
  return (
    <div className="space-y-2">
      <h1 className="text-3xl font-bold tracking-tight">Explore activities</h1>
      <p className="text-ink-muted">Activities at {school.name} will appear here.</p>
    </div>
  );
}
