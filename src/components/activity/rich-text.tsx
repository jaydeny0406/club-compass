// Plain text typed by staff or read from a document, shown a little nicer: lines that start with
// "- " become a bulleted list, and web addresses become links. Never renders HTML.

type Block = { kind: "text"; lines: string[] } | { kind: "list"; lines: string[] };

const BULLET = /^\s*[-•*]\s+/;

export function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.split(/\r?\n/)) {
    const kind = BULLET.test(line) ? "list" : "text";
    const content = kind === "list" ? line.replace(BULLET, "") : line;
    if (!content.trim()) {
      blocks.push({ kind: "text", lines: [] }); // a blank line starts a new paragraph
      continue;
    }
    const last = blocks.at(-1);
    if (last && last.kind === kind && last.lines.length > 0) last.lines.push(content);
    else blocks.push({ kind, lines: [content] });
  }
  return blocks.filter((b) => b.lines.length > 0);
}

/** Turns web addresses into links; a full stop or bracket after one isn't part of it. */
function withLinks(text: string): React.ReactNode[] {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => {
    if (i % 2 === 0) return part;
    const url = part.replace(/[).,;:!?\]]+$/, "");
    return (
      <span key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-brand underline">
          {url}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        {part.slice(url.length)}
      </span>
    );
  });
}

export function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-2">
      {toBlocks(text).map((block, i) =>
        block.kind === "list" ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {block.lines.map((line, n) => (
              <li key={n}>{withLinks(line)}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {withLinks(block.lines.join("\n"))}
          </p>
        ),
      )}
    </div>
  );
}
