"use client";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { removeImportAction } from "./check-actions";
import { useCheckAction } from "./use-check-action";

/** Deletes an import and its unpublished drafts. Clubs that were already added stay. */
export function RemoveImport({ schoolSlug, importId, fileName, isDone, goBack }: { schoolSlug: string; importId: string; fileName: string; isDone: boolean; goBack?: boolean }) {
  const router = useRouter();
  const { pending, result, run } = useCheckAction();

  function remove() {
    const question = isDone
      ? `Remove “${fileName}” from this list? The clubs it added stay on the site.`
      : `Remove this import of “${fileName}”? Its unpublished drafts are deleted for good. Clubs that were already added stay on the site.`;
    if (!window.confirm(question)) return;
    run(
      () => removeImportAction(schoolSlug, importId),
      () => (goBack ? router.push(`/s/${schoolSlug}/admin/import`) : undefined),
    );
  }

  return (
    <div className="space-y-2">
      <button type="button" onClick={remove} disabled={pending} className={buttonClass("danger", "sm")}>
        {pending ? "Removing…" : isDone ? "Remove from this list" : "Remove this import"}
        <span className="sr-only"> ({fileName})</span>
      </button>
      {result && !result.ok ? <Notice tone="danger">{result.message}</Notice> : null}
    </div>
  );
}
