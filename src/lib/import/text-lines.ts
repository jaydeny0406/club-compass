// Turns what the file readers give us (PDF text pieces, Word HTML, spreadsheet rows) into plain
// lines that read in order. Links hidden behind words are written out, because directories often
// keep a teacher's email behind their name. Pure functions: nothing here opens a file.

/** Text in different columns or table cells on the same line is split with this. */
export const CELL_GAP = " | ";

// -------------------------------------------------------------------------------------- links

/** A link target worth keeping as text: an email address, or a web address without tracking. */
export function readableLink(url: string | null | undefined): string | null {
  let target = (url ?? "").trim();
  if (/^mailto:/i.test(target)) {
    const address = decode(target.slice(7).split("?")[0] ?? "").trim();
    return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) ? address : null;
  }
  // Google Docs wraps links: https://www.google.com/url?q=https://example.org&sa=D...
  const wrapped = /^https?:\/\/(?:www\.)?google\.com\/url\?(?:.*&)?q=([^&]+)/i.exec(target);
  if (wrapped?.[1]) target = decode(wrapped[1]);
  return /^https?:\/\/[^\s]+$/i.test(target) ? target : null;
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

const bare = (text: string) =>
  text
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[\s/]+$/, "");

/** "Ms. Patel" + mailto:ms.patel@school.org -> "Ms. Patel (link: ms.patel@school.org)" */
export function withLink(text: string, url: string | null | undefined): string {
  const target = readableLink(url);
  if (!target || text.toLowerCase().replace(/\s+/g, "").includes(bare(target))) return text;
  const end = text.length - text.trimEnd().length;
  return `${text.trimEnd()} (link: ${target})${end ? " " : ""}`;
}

// ---------------------------------------------------------------------------------------- PDF

export type PdfPiece = { str: string; x: number; y: number; width: number; height: number; fontSize: number };
export type PdfLink = { url: string | null; bounds: { x: number; y: number; width: number; height: number } };

type Piece = { text: string; x: number; end: number; y: number; size: number; spaceBefore: boolean };

/**
 * One PDF page as lines. Pieces are kept in the order the PDF stores them (reading order for
 * anything made in a word processor), so the lines of two table cells never get mixed together.
 */
export function pdfPageToLines(items: PdfPiece[], links: PdfLink[] = []): string[] {
  const lines: Piece[][] = [];
  let last: Piece | null = null;
  let space = false;
  for (const item of items) {
    if (item.str.trim() === "") {
      space = true;
      continue;
    }
    const size = item.fontSize || item.height || 10;
    const piece: Piece = { text: item.str, x: item.x, end: item.x + item.width, y: item.y, size, spaceBefore: space };
    space = false;
    const sameLine = last !== null && Math.abs(piece.y - last.y) <= 0.5 * Math.max(size, last.size) && piece.x >= last.x - 1;
    if (sameLine) lines[lines.length - 1]!.push(piece);
    else lines.push([piece]);
    last = piece;
  }

  const loose = placeLinks(lines, links);
  const result: string[] = [];
  lines.forEach((pieces, i) => {
    result.push(joinPieces(pieces));
    // A link on a picture or button has no words of its own; it goes after the line above it.
    for (const target of loose.get(i) ?? []) result.push(`(link: ${target})`);
  });
  for (const target of loose.get(-1) ?? []) result.unshift(`(link: ${target})`);
  return result.map(tidyLine).filter(Boolean);
}

function joinPieces(pieces: Piece[]): string {
  let text = "";
  let previous: Piece | null = null;
  for (const piece of pieces) {
    if (previous) {
      const gap = piece.x - previous.end;
      const size = Math.max(piece.size, previous.size);
      if (gap > 2.5 * size) text = text.trimEnd() + CELL_GAP;
      else if (gap > 0.12 * size || piece.spaceBefore) text += " ";
    }
    text += piece.text;
    previous = piece;
  }
  return text;
}

/** Writes link targets into the pieces they cover. Returns the ones that cover no text, by line. */
function placeLinks(lines: Piece[][], links: PdfLink[]): Map<number, string[]> {
  const loose = new Map<number, string[]>();
  links.forEach((link, i) => {
    const target = readableLink(link.url);
    if (!target) return;
    const { x, y, width, height } = link.bounds;
    // A link that wraps onto the next line is stored once per line; write it at the end only.
    const next = links[i + 1];
    if (next?.url === link.url && next.bounds.y < y && y - (next.bounds.y + next.bounds.height) < height) return;

    let hit: { piece: Piece; line: Piece[] } | null = null;
    for (const line of lines) {
      for (const piece of line) {
        const middle = piece.y + piece.size * 0.3;
        const overlap = Math.min(piece.end, x + width) - Math.max(piece.x, x);
        if (middle >= y - 1 && middle <= y + height + 1 && overlap > Math.min(width, piece.end - piece.x) * 0.4) hit = { piece, line };
      }
    }
    if (hit) {
      const { piece, line } = hit;
      if (bare(line.map((p) => p.text).join("")).replace(/\s+/g, "").includes(bare(target))) return;
      // The link may cover only the first words of a longer piece.
      const share = (x + width - piece.x) / Math.max(piece.end - piece.x, 1);
      let at = piece.text.length;
      if (share < 0.97) {
        const guess = Math.round(share * piece.text.length);
        const boundary = [...piece.text.matchAll(/(?<=\S)(?=[\s,;:)]|$)/g)].map((m) => m.index);
        at = boundary.reduce((best, b) => (Math.abs(b - guess) < Math.abs(best - guess) ? b : best), piece.text.length);
      }
      piece.text = `${piece.text.slice(0, at)} (link: ${target})${piece.text.slice(at)}`;
      return;
    }
    const above = lines.reduce((best, line, n) => ((line[0]?.y ?? 0) >= y ? n : best), -1);
    const list = loose.get(above) ?? [];
    if (!list.includes(target)) loose.set(above, [...list, target]);
  });
  return loose;
}

// --------------------------------------------------------------------------------------- Word

const HEADINGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);

/** The HTML made from a Word document as lines: "# " for headings, "- " for list items. */
export function htmlToLines(html: string): string[] {
  const document = new DOMParser().parseFromString(html, "text/html");
  return blockLines(document.body, 0).map(tidyLine).filter(Boolean);
}

function inlineText(node: Node): string {
  if (node.nodeType === 3) return (node.nodeValue ?? "").replace(/\s+/g, " ");
  if (node.nodeType !== 1) return "";
  const element = node as Element;
  if (element.tagName === "BR") return "\n";
  if (element.tagName === "UL" || element.tagName === "OL" || element.tagName === "TABLE") return "";
  const text = Array.from(element.childNodes).map(inlineText).join("");
  return element.tagName === "A" ? withLink(text, element.getAttribute("href")) : text;
}

function blockLines(parent: Element, depth: number): string[] {
  const lines: string[] = [];
  let loose = "";
  const flush = () => {
    if (loose.trim()) lines.push(...loose.split("\n"));
    loose = "";
  };
  for (const child of Array.from(parent.childNodes)) {
    const tag = child.nodeType === 1 ? (child as Element).tagName : "";
    if (tag === "UL" || tag === "OL") {
      flush();
      for (const item of Array.from((child as Element).children)) {
        const [first = "", ...rest] = inlineText(item).split("\n");
        lines.push(`${"  ".repeat(depth)}- ${first}`, ...rest);
        for (const nested of Array.from(item.children)) {
          if (nested.tagName === "UL" || nested.tagName === "OL") lines.push(...blockLines(wrap(nested), depth + 1));
        }
      }
    } else if (tag === "TABLE") {
      flush();
      const rows = Array.from((child as Element).querySelectorAll("tr"))
        .filter((row) => row.closest("table") === child)
        .map((row) => Array.from(row.children).map((cell) => blockLines(cell, 0).map(tidyLine).filter(Boolean).join("\n")));
      lines.push(...tableToLines(rows, { rowMarkers: false }));
    } else if (HEADINGS.has(tag)) {
      flush();
      const text = inlineText(child).replace(/\n/g, " ").trim();
      if (text) lines.push(`# ${text}`);
    } else if (tag === "P" || tag === "DIV" || tag === "BLOCKQUOTE" || tag === "SECTION") {
      flush();
      const hasBlocks = Array.from((child as Element).children).some((c) => ["P", "DIV", "UL", "OL", "TABLE"].includes(c.tagName));
      lines.push(...(hasBlocks ? blockLines(child as Element, depth) : inlineText(child).split("\n")));
    } else {
      loose += inlineText(child);
    }
  }
  flush();
  return lines;
}

function wrap(element: Element): Element {
  const holder = element.ownerDocument.createElement("div");
  holder.appendChild(element.cloneNode(true));
  return holder;
}

// ------------------------------------------------------------------------ spreadsheets, tables

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A spreadsheet cell as text. Excel keeps times as dates in 1899, 1900 or 1904. */
export function cellText(value: string | number | boolean | Date | null | undefined): string {
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(Math.round(value * 1e6) / 1e6);
  if (typeof value === "string") return value.replace(/\r\n?/g, "\n").trim();
  if (Number.isNaN(value.getTime())) return "";
  const rounded = new Date(Math.round(value.getTime() / 60_000) * 60_000);
  const minutes = rounded.getUTCHours() * 60 + rounded.getUTCMinutes();
  const time = `${((Math.floor(minutes / 60) + 11) % 12) + 1}:${String(minutes % 60).padStart(2, "0")} ${minutes >= 720 ? "PM" : "AM"}`;
  if (rounded.getUTCFullYear() <= 1904) return time;
  const date = `${MONTHS[rounded.getUTCMonth()]} ${rounded.getUTCDate()}, ${rounded.getUTCFullYear()}`;
  return minutes === 0 ? date : `${date} ${time}`;
}

/** Which row holds the column names ("Club", "Sponsor", "Email"), or -1 when it isn't clear. */
export function findHeaderRow(rows: string[][]): number {
  const width = Math.max(0, ...rows.map((row) => row.filter(Boolean).length));
  if (width < 3) return -1;
  const limit = Math.min(rows.length - 1, 12);
  for (let i = 0; i < limit; i += 1) {
    const cells = rows[i]!.filter(Boolean);
    if (cells.length < Math.max(2, width * 0.6)) continue;
    const short = cells.every((c) => c.length <= 80 && /\p{L}/u.test(c) && !/@|https?:/i.test(c));
    const unique = new Set(cells.map((c) => c.toLowerCase())).size === cells.length;
    const followed = rows.slice(i + 1).some((row) => row.filter(Boolean).length >= 2);
    return short && unique && followed ? i : -1;
  }
  return -1;
}

/**
 * Table rows as lines. With clear column names every answer is labelled ("Sponsor: Ms. Patel"),
 * so an answer never loses its question. Otherwise rows stay "a | b | c".
 */
export function tableToLines(rows: string[][], options: { rowMarkers: boolean } = { rowMarkers: true }): string[] {
  const header = findHeaderRow(rows);
  const lines: string[] = [];
  rows.forEach((row, i) => {
    if (!row.some(Boolean)) return;
    if (header < 0 || i <= header) {
      const cells = row.filter(Boolean);
      if (cells.every((c) => !c.includes("\n"))) lines.push(cells.join(CELL_GAP));
      else for (const cell of cells) lines.push(...cell.split("\n"));
      return;
    }
    if (options.rowMarkers) lines.push(`--- Row ${i + 1} ---`);
    row.forEach((cell, column) => {
      if (!cell) return;
      const label = (rows[header]![column] || `Column ${column + 1}`).replace(/\s+/g, " ").replace(/[:\s]+$/, "");
      const [first = "", ...rest] = cell.split("\n");
      lines.push(`${label}: ${first}`, ...rest);
    });
  });
  return lines.map(tidyLine).filter(Boolean);
}

/** Copies the value of a merged cell ("STEM" next to ten rows) into every cell it covers. */
export function fillMergedCells(rows: string[][], merged: [[number, number], [number, number]][]): string[][] {
  const filled = rows.map((row) => [...row]);
  for (const [[top, left], [bottom, right]] of merged) {
    const value = filled[top]?.[left];
    if (!value || bottom === top) continue; // a title stretched across columns is not repeated
    for (let r = top; r <= bottom; r += 1) if (filled[r] && left <= right) filled[r]![left] = value;
  }
  return filled;
}

// ------------------------------------------------------------------------------------- shared

/** One space between words; list bullets and private-use symbols become "-". */
export function tidyLine(line: string): string {
  const indent = /^ *(?=- )/.exec(line)?.[0] ?? "";
  const text = line
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]/g, "")
    .replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000\t]/g, " ")
    .replace(/^\s*[\u2022\u25cf\u25cb\u25aa\u25a0\u25e6\u2023\u2043\u2219\u2605\u2606\u2713\u2714\u25ba\u25b6\u2192\u2794\u27a2\u27a4\ue000-\uf8ff]\s*/, "- ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? indent + text : "";
}

/** Joins the pages or tabs of one document, each under its own "=== … ===" line. */
export function joinParts(parts: { label: string; lines: string[] }[]): string {
  const full = parts.filter((part) => part.lines.length > 0);
  return full.map((part) => [part.label ? `=== ${part.label} ===` : "", ...part.lines].filter(Boolean).join("\n")).join("\n");
}
