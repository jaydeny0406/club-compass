"use client";
// Keeps asking the server to read the next few clubs until all of them have been read. Closing the
// page only pauses this: it goes on where it stopped when the page is opened again.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import { continueImportAction, type ImportProgress } from "./reading-actions";

const WAIT_SECONDS = 20;
/** After waiting this often in a row (5 minutes), a person has to press Continue. */
const MAX_WAITS = 15;

export function ReadingProgress({ schoolSlug, importId, read, total }: { schoolSlug: string; importId: string; read: number; total: number }) {
  const router = useRouter();
  const [progress, setProgress] = useState<ImportProgress>({ state: "go-on", read, total });
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function readOn() {
      let waits = 0;
      while (!stopped) {
        const next: ImportProgress = await continueImportAction(schoolSlug, importId).catch(() => ({ state: "paused", message: CONNECTION_ERROR }));
        if (stopped) return;
        waits = next.state === "wait" ? waits + 1 : 0;
        const state = waits > MAX_WAITS ? "paused" : next.state;
        setProgress((before) => ({ read: next.read ?? before.read, total: next.total ?? before.total, state, message: next.message }));
        if (state === "finished") router.refresh();
        if (state === "finished" || state === "paused") return;
        if (state === "wait") await new Promise((resolve) => (timer = setTimeout(resolve, WAIT_SECONDS * 1000)));
      }
    }
    void readOn();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [round, schoolSlug, importId, router]);

  const { state, message, read: done = 0, total: all = 0 } = progress;
  const label = state === "finished" ? "Finished. Opening the clubs…" : all > 0 ? `${done} of ${all} clubs read` : "Looking for the clubs in the document…";
  return (
    <section aria-labelledby="reading" className={`${cardClass} space-y-4 p-4 sm:p-6`}>
      <h2 id="reading" className="text-lg font-semibold">
        Reading the document
      </h2>
      <div className="space-y-2">
        <p role="status" className="font-medium">
          {label}
        </p>
        <progress aria-labelledby="reading" className="h-3 w-full accent-[var(--color-brand)]" {...(all > 0 ? { value: done, max: all } : {})} />
      </div>
      {state === "paused" ? (
        <Notice tone="warning" title="Reading has stopped for now">
          <p>{message}</p>
          <p>The clubs that were already read are kept.</p>
        </Notice>
      ) : state === "wait" ? (
        <Notice tone="info">
          {message} This page tries again by itself every {WAIT_SECONDS} seconds.
        </Notice>
      ) : (
        <p className="text-sm text-ink-muted">Keep this page open. A long directory can take several minutes. If you close the page, reading goes on when you come back.</p>
      )}
      {state === "paused" ? (
        <button
          type="button"
          className={buttonClass("primary")}
          onClick={() => {
            setProgress({ ...progress, state: "go-on", message: undefined });
            setRound(round + 1);
          }}
        >
          Continue
        </button>
      ) : null}
    </section>
  );
}
