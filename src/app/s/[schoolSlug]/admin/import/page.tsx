import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/ui/notice";
import { checkAiConnection } from "@/features/import/ai-reader";
import { ImportForm } from "@/features/import/import-form";
import { ImportList } from "@/features/import/import-list";
import { listImports, loadDomains } from "@/features/import/queries";
import { practiceModeEnabled } from "@/features/import/settings";
import { requireArea } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Import clubs" };

export default async function ImportClubsPage({ params }: PageProps<"/s/[schoolSlug]/admin/import">) {
  const { schoolSlug } = await params;
  const { school } = await requireArea(schoolSlug, "admin");
  const [imports, domains] = await Promise.all([listImports(school.id), loadDomains(school.id)]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href={`/s/${schoolSlug}/admin`} className="text-sm font-semibold text-brand">
          ← Admin
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Import clubs from a document</h1>
        <p className="max-w-prose text-ink-muted">
          Upload the document or spreadsheet your school already has about its clubs. Each club gets a page with everything the document says, so teachers only have to keep it up to
          date. You check the clubs before students see them.
        </p>
      </div>
      <Suspense>
        <AiStatus />
      </Suspense>
      <ImportForm schoolSlug={schoolSlug} domains={domains} practiceMode={practiceModeEnabled} />
      <section aria-labelledby="imports" className="space-y-3">
        <h2 id="imports" className="text-xl font-bold">
          Your imports
        </h2>
        <ImportList imports={imports} schoolSlug={schoolSlug} timeZone={school.timezone} />
      </section>
    </div>
  );
}

/** Loads after the rest of the page, because it asks the AI service whether it can be used. */
async function AiStatus() {
  const ai = await checkAiConnection();
  if (ai.connected) return null;
  return (
    <Notice tone="warning" title="Documents can’t be read yet">
      <p>{ai.message}</p>
      {practiceModeEnabled ? <p>You can already try the made-up practice directory: it is in this project’s “samples” folder and needs no AI account.</p> : null}
    </Notice>
  );
}
