"use client";
// One button for a whole group, for a directory with many clubs in it.
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { hasEditor, type ClubGroup, type ClubView } from "@/lib/import/club-view";
import { handOverClubsAction } from "./check-actions";
import { retryClubsAction } from "./reading-actions";
import { useCheckAction } from "./use-check-action";

export function GroupAction({ schoolSlug, importId, group, clubs }: { schoolSlug: string; importId: string; group: ClubGroup; clubs: ClubView[] }) {
  const { pending, result, run } = useCheckAction();
  const handOver = group === "look" || group === "incomplete";
  const ids = (group === "failed" ? clubs : handOver ? clubs.filter(hasEditor) : []).map((c) => c.id);
  if (ids.length < 2) return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => (handOver ? handOverClubsAction : retryClubsAction)(schoolSlug, importId, ids))}
          className={buttonClass("secondary", "sm")}
        >
          {handOver ? `Let the teachers finish ${ids.length === clubs.length ? `all ${ids.length}` : `${ids.length} of these`}` : `Try all ${ids.length} again`}
        </button>
        {handOver ? <span className="text-sm text-ink-muted">They find them as drafts under My Activities. Students can’t see them yet.</span> : null}
      </div>
      {result && !result.ok ? <Notice tone="danger">{result.message}</Notice> : null}
    </div>
  );
}
