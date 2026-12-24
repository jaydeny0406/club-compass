// Opens the school's document in the admin's own browser and turns it into lines of text. The file
// itself is never uploaded. Each reader is only downloaded when a file of that kind is chosen.
import { cellText, fillMergedCells, htmlToLines, pdfPageToLines, tableToLines, tidyLine, withLink } from "./text-lines";
import type { FileKind } from "./types";
import { isExtrasFile, sheetExtras } from "./xlsx-links";

/** A page of a PDF, a tab of a spreadsheet, or the whole of anything else (no label). */
export type DocumentPart = { label: string; lines: string[]; hidden: boolean };
export type OpenedDocument = { fileName: string; kind: FileKind; parts: DocumentPart[] };

/** A problem with the file, worded for the person who chose it. */
export class DocumentProblem extends Error {}

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const ACCEPTED_FILES = ".pdf,.docx,.xlsx,.csv,.tsv,.txt,.md";

const SAVE_AS: Record<string, string> = {
  doc: "This is an older Word file. Open it in Word, choose Save As, pick “Word Document (.docx)”, and upload that.",
  xls: "This is an older Excel file. Open it in Excel, choose Save As, pick “Excel Workbook (.xlsx)”, and upload that.",
  pages: "This is a Pages file. In Pages choose File, Export To, Word or PDF, and upload that.",
  numbers: "This is a Numbers file. In Numbers choose File, Export To, Excel or CSV, and upload that.",
  gdoc: "This is only a shortcut to a Google Doc. In Google Docs choose File, Download, Microsoft Word, and upload that.",
  gsheet: "This is only a shortcut to a Google Sheet. In Google Sheets choose File, Download, Microsoft Excel, and upload that.",
  rtf: "Open this file in Word, choose Save As, pick “Word Document (.docx)”, and upload that.",
  odt: "Open this file, choose Save As, pick “Word Document (.docx)” or PDF, and upload that.",
  ods: "Open this file, choose Save As, pick “Excel Workbook (.xlsx)”, and upload that.",
  pptx: "Slides can’t be read directly. In PowerPoint choose Save As, pick PDF, and upload that.",
};

const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((b, i) => bytes[i] === b);

export async function readDocument(file: File): Promise<OpenedDocument> {
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  if (file.size === 0) throw new DocumentProblem("That file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new DocumentProblem("That file is larger than 20 MB. Try saving a smaller copy, or split it in two.");
  if (SAVE_AS[extension]) throw new DocumentProblem(SAVE_AS[extension]);

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const opened = (kind: FileKind, parts: DocumentPart[]): OpenedDocument => {
    if (!parts.some((p) => p.lines.length > 0)) throw new DocumentProblem("There is no text in that file.");
    return { fileName: file.name, kind, parts };
  };

  // Go by what is inside the file first: names can be wrong.
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return opened("PDF", await readPdf(bytes));
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) {
    throw new DocumentProblem("This file has a password or is an older Office file. Open it, remove the password, save it as .docx or .xlsx, and upload that.");
  }
  if (startsWith(bytes, [0x50, 0x4b])) {
    if (extension === "xlsx" || extension === "xlsm") return opened("SPREADSHEET", await readWorkbook(buffer));
    if (extension === "docx" || extension === "docm") return opened("WORD", await readWord(buffer));
  }
  if (extension === "csv" || extension === "tsv") return opened("SPREADSHEET", await readCsv(bytes));
  if (extension === "txt" || extension === "md") {
    return opened("TEXT", [{ label: "", lines: decodeText(bytes).split(/\r\n?|\n/).map(tidyLine).filter(Boolean), hidden: false }]);
  }
  throw new DocumentProblem("That kind of file can’t be read. Use a PDF, Word (.docx), Excel (.xlsx) or CSV file.");
}

async function readPdf(bytes: Uint8Array): Promise<DocumentPart[]> {
  const { extractLinkItems, extractTextItems, getDocumentProxy } = await import("unpdf");
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(bytes);
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") {
      throw new DocumentProblem("This PDF has a password. Save a copy without one and upload that.");
    }
    throw new DocumentProblem("This PDF can’t be opened. It may be damaged. Try downloading or saving it again.");
  }
  const { items } = await extractTextItems(pdf);
  const { links } = await extractLinkItems(pdf);
  const letters = items.flat().reduce((n, item) => n + item.str.trim().length, 0);
  // A scan is a photo of each page: a few stray letters at most.
  if (letters < items.length * 20) {
    throw new DocumentProblem("This PDF is a picture of the pages (a scan), so there is no text to read. Ask for the original Word, Google Docs or Excel file.");
  }
  return items.map((page, i) => ({ label: `Page ${i + 1}`, lines: pdfPageToLines(page, links[i] ?? []), hidden: false }));
}

async function readWord(buffer: ArrayBuffer): Promise<DocumentPart[]> {
  const loaded = await import("mammoth");
  const mammoth = loaded.default ?? loaded;
  try {
    const { value } = await mammoth.convertToHtml(
      { arrayBuffer: buffer },
      { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
    );
    return [{ label: "", lines: htmlToLines(value), hidden: false }];
  } catch {
    throw new DocumentProblem("This Word file can’t be opened. It may be damaged. Try saving a new copy, or save it as a PDF.");
  }
}

async function readWorkbook(buffer: ArrayBuffer): Promise<DocumentPart[]> {
  const [{ default: readExcel }, { unzipSync, strFromU8 }] = await Promise.all([
    import("read-excel-file/universal-single-thread"),
    import("fflate"),
  ]);
  try {
    const sheets = await readExcel(buffer, { detailed: true });
    const zipped = unzipSync(new Uint8Array(buffer), { filter: (f) => isExtrasFile(f.name) && f.originalSize < 50_000_000 });
    const extras = sheetExtras(Object.fromEntries(Object.entries(zipped).map(([name, data]) => [name, strFromU8(data)])));
    return sheets.map(({ sheet, cells, mergedCells }) => {
      const extra = extras.find((e) => e.name === sheet);
      const rows = cells.map((row, r) => row.map((cell, c) => withLink(cellText(cell?.value), extra?.links.get(`${r},${c}`))));
      return { label: `Tab: ${sheet}`, lines: tableToLines(fillMergedCells(rows, mergedCells ?? [])), hidden: extra?.hidden ?? false };
    });
  } catch {
    throw new DocumentProblem("This Excel file can’t be opened. It may be damaged or have a password. Try saving a new copy, or save it as CSV.");
  }
}

async function readCsv(bytes: Uint8Array): Promise<DocumentPart[]> {
  const { default: Papa } = await import("papaparse");
  const { data } = Papa.parse<string[]>(decodeText(bytes), { skipEmptyLines: false });
  return [{ label: "", lines: tableToLines(data.map((row) => row.map((cell) => cellText(cell)))), hidden: false }];
}

/** UTF-8, or the older Windows encoding that Excel uses for "CSV (Comma delimited)". */
export function decodeText(bytes: Uint8Array): string {
  const text = new TextDecoder("utf-8").decode(bytes);
  return text.includes("\ufffd") ? new TextDecoder("windows-1252").decode(bytes) : text;
}
