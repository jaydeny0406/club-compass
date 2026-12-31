import { Link } from "@/components/ui/link";
import { Pill } from "@/components/activity/badges";
import { buttonClass, cardClass } from "@/components/ui/styles";
import { formatDate } from "@/lib/activities/format";
import type { ImportListEntry } from "./queries";
import { RemoveImport } from "./remove-import";

const clubs = (n: number) => `${n} ${n === 1 ? "club" : "clubs"}`;

function describe(entry: ImportListEntry): { text: string; tone: "warning" | "success" | "info" } {
  if (entry.status === "DONE") return { text: entry.added > 0 ? `Done: ${clubs(entry.added)} added` : "Done: nothing added", tone: "success" };
  if (entry.status === "CHECKING") return { text: entry.open > 0 ? `${clubs(entry.open)} to check` : "No clubs found", tone: "warning" };
  return { text: "Not finished reading", tone: "info" };
}

export function ImportList({ imports, schoolSlug, timeZone }: { imports: ImportListEntry[]; schoolSlug: string; timeZone: string }) {
  if (imports.length === 0) return <p className="text-ink-muted">Nothing has been imported yet.</p>;
  return (
    <ul className="space-y-3">
      {imports.map((entry) => {
        const { text, tone } = describe(entry);
        const isDone = entry.status === "DONE";
        return (
          <li key={entry.id} className={`${cardClass} flex flex-wrap items-center justify-between gap-3 p-4`}>
            <div className="min-w-0 space-y-1">
              <p className="font-semibold break-all">{entry.fileName}</p>
              <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <Pill tone={tone}>{text}</Pill>
                {entry.isPractice ? <Pill>Practice</Pill> : null}
                <span>Started {formatDate(entry.createdAt, timeZone)}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <Link href={`/s/${schoolSlug}/admin/import/${entry.id}`} className={buttonClass(isDone ? "secondary" : "primary", "sm")}>
                {isDone ? "See what was added" : "Continue"}
                <span className="sr-only"> ({entry.fileName})</span>
              </Link>
              <RemoveImport schoolSlug={schoolSlug} importId={entry.id} fileName={entry.fileName} isDone={isDone} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
