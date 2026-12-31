"use client";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { deleteClubAction } from "./club-actions";
import { useAdminAction } from "./use-admin-action";

/** Only for a club that students have never seen. Any other club can be hidden, but not deleted. */
export function DeleteClub({ schoolSlug, activityId, name }: { schoolSlug: string; activityId: string; name: string }) {
  const router = useRouter();
  const { pending, note, run } = useAdminAction();
  function remove() {
    if (!window.confirm(`Delete “${name}” for good? Everything on its page is gone then.`)) return;
    run(
      () => deleteClubAction(schoolSlug, activityId),
      () => router.replace(`/s/${schoolSlug}/admin/activities?deleted=1`),
    );
  }
  return (
    <div className="space-y-3 border-t border-line pt-5">
      <h3 className="font-semibold">Added by mistake?</h3>
      <p className="text-sm text-ink-muted">Students have never seen this club, so you can still delete it.</p>
      {note && !note.ok ? <Notice tone="danger">{note.message}</Notice> : null}
      <button type="button" disabled={pending || note?.ok} onClick={remove} className={buttonClass("danger")}>
        {pending || note?.ok ? "Deleting…" : "Delete club"}
      </button>
    </div>
  );
}
