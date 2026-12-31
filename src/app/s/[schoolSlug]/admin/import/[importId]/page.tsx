import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { notFound } from "next/navigation";
import { Pill } from "@/components/activity/badges";
import { loadTaxonomy } from "@/features/activities/queries";
import { CheckScreen } from "@/features/import/check-screen";
import { ImportSummary } from "@/features/import/import-summary";
import { loadImport } from "@/features/import/queries";
import { ReadingProgress } from "@/features/import/reading-progress";
import { RemoveImport } from "@/features/import/remove-import";
import { requireArea } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Club import" };
/** Reading a few clubs at once can take a few minutes (seconds; also applies to this page's actions). */
export const maxDuration = 300;

export default async function ImportPage({ params }: PageProps<"/s/[schoolSlug]/admin/import/[importId]">) {
  const { schoolSlug, importId } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const [detail, taxonomy] = await Promise.all([loadImport(school.id, importId), loadTaxonomy(school.id)]);
  if (!detail) notFound();
  const isReading = detail.status === "FINDING" || detail.status === "READING";
  const isDone = detail.status === "DONE";
  const unread = detail.clubs.filter((c) => c.status === "WAITING" || c.status === "READING").length;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href={`/s/${schoolSlug}/admin/import`} className="text-sm font-semibold text-brand">
          ← Import clubs
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">{isReading ? "Reading your document" : isDone ? "What was added" : "Check the clubs"}</h1>
        <p className="flex flex-wrap items-center gap-2 text-ink-muted">
          <span className="break-all">{detail.fileName}</span>
          {detail.isPractice ? <Pill>Practice</Pill> : null}
        </p>
        {!isReading && !isDone && detail.clubs.length > 0 ? (
          <p className="max-w-prose">Students don’t see any of this until you publish it. If something looks odd, compare it with your document.</p>
        ) : null}
      </div>
      {isReading ? (
        <ReadingProgress schoolSlug={schoolSlug} importId={detail.id} read={detail.clubs.length - unread} total={detail.clubs.length} />
      ) : isDone ? (
        <ImportSummary detail={detail} schoolSlug={schoolSlug} />
      ) : (
        <CheckScreen detail={detail} schoolSlug={schoolSlug} taxonomy={taxonomy} />
      )}
      <div className="border-t border-line pt-6">
        <RemoveImport schoolSlug={schoolSlug} importId={detail.id} fileName={detail.fileName} isDone={isDone} goBack />
      </div>
    </div>
  );
}
