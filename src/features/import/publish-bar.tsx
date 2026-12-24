"use client";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { publishClubsAction } from "./check-actions";
import { useCheckAction } from "./use-check-action";

type Props = {
  schoolSlug: string;
  importId: string;
  /** Clubs with nothing left to check. */
  ready: string[];
  /** Pages on the site that the document has nothing new for. */
  same: string[];
  /** Clubs that still need the admin. */
  waiting: number;
  editors: { now: number; later: number };
};

const clubs = (n: number) => `${n} ${n === 1 ? "club" : "clubs"}`;

export function PublishBar({ schoolSlug, importId, ready, same, waiting, editors }: Props) {
  const { pending, result, run } = useCheckAction();
  const teachers = editors.now + editors.later;
  const canFinish = ready.length > 0 || (same.length > 0 && waiting === 0);
  return (
    <section id="publish" tabIndex={-1} aria-label="Publish" className={`${cardClass} space-y-3 border-brand/40 p-4 focus:outline-none sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-prose space-y-1">
          <p className="text-lg font-semibold">
            {ready.length > 0 ? `${clubs(ready.length)} ready to publish` : waiting > 0 ? "Nothing is ready to publish yet" : same.length > 0 ? "There is nothing new to publish" : "Nothing left to publish"}
          </p>
          <p className="text-sm text-ink-muted">
            {ready.length > 0 ? "Students see them as soon as you publish. " : ""}
            {ready.length > 0 && teachers > 0
              ? `${teachers} ${teachers === 1 ? "teacher gets" : "teachers get"} access to edit: ${[
                  editors.now > 0 ? `${editors.now} right away` : null,
                  editors.later > 0 ? `${editors.later} when they first sign in with their school account` : null,
                ]
                  .filter(Boolean)
                  .join(", ")}. `
              : ""}
            {waiting > 0 ? `${clubs(waiting)} below still ${waiting === 1 ? "needs" : "need"} you. ` : ""}
          </p>
        </div>
        <button
          type="button"
          disabled={pending || !canFinish}
          onClick={() => run(() => publishClubsAction(schoolSlug, importId, [...ready, ...(waiting === 0 ? same : [])]))}
          className={buttonClass("primary")}
        >
          {pending ? "Publishing…" : ready.length > 0 ? `Publish ${clubs(ready.length)}` : "Finish this import"}
        </button>
      </div>
      {result ? <Notice tone={result.ok ? "success" : "danger"}>{result.message}</Notice> : null}
    </section>
  );
}
