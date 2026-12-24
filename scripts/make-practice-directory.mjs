// Makes the files in samples/ from src/features/import/practice-directory.ts: one made-up club
// directory as a PDF, a Word file, an Excel file and a CSV, to try the import with. No real clubs
// or people are in it. Run it again after changing the practice directory:
//   node scripts/make-practice-directory.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { PRACTICE_CLUBS, PRACTICE_TITLE } from "../src/features/import/practice-directory.ts";
import { PRACTICE_MARKER } from "../src/features/import/practice-marker.ts";

const FOLDER = "samples";
const NAME = `${FOLDER}/practice-club-directory`;
const NOTE = `${PRACTICE_MARKER}. None of these clubs are real.`;

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;

/** "Teacher: [Mr. Rivera](mailto:...)" -> pieces of text, some with an address. */
function pieces(line) {
  const parts = [];
  let end = 0;
  for (const match of line.matchAll(LINK)) {
    if (match.index > end) parts.push({ text: line.slice(end, match.index) });
    parts.push({ text: match[1], url: match[2] });
    end = match.index + match[0].length;
  }
  if (end < line.length) parts.push({ text: line.slice(end) });
  return parts;
}
const inContents = PRACTICE_CLUBS.filter((c) => c.kind !== "OTHER").map((c) => c.heading);
const writeUps = PRACTICE_CLUBS.filter((c) => c.kind !== "LISTED_ONLY");
const isBullet = (line) => line.startsWith("- ");

/** The same content always gives the same file. */
const zip = (files) => zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])), { mtime: new Date(2026, 0, 1) });
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OFFICE = "http://schemas.openxmlformats.org";
const relationships = (items) =>
  `${XML}<Relationships xmlns="${OFFICE}/package/2006/relationships">${items
    .map(({ id, type, target, external }) => `<Relationship Id="${id}" Type="${OFFICE}/officeDocument/2006/relationships/${type}" Target="${escape(target)}"${external ? ' TargetMode="External"' : ""}/>`)
    .join("")}</Relationships>`;

// ------------------------------------------------------------------------------------------------
// PDF: printed by the browser, like "Download as PDF" in Google Docs
// ------------------------------------------------------------------------------------------------
async function makePdf() {
  const inline = (line) => pieces(line).map(({ text, url }) => (url ? `<a href="${escape(url)}">${escape(text)}</a>` : escape(text))).join("");
  const body = writeUps
    .map(({ heading, lines }) => `<h2>${escape(heading)}</h2>${lines.map((l) => (isBullet(l) ? `<ul><li>${inline(l.slice(2))}</li></ul>` : `<p>${inline(l)}</p>`)).join("")}`)
    .join("");
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${PRACTICE_TITLE}</title>
    <style>body{font:11pt Arial,sans-serif;line-height:1.4} h1{font-size:20pt} h2{font-size:15pt;margin:18pt 0 4pt;break-after:avoid} p{margin:3pt 0} ul{margin:0}</style>
    <h1>${PRACTICE_TITLE}</h1><p>${NOTE}</p><p><b>Contents</b></p>${inContents.map((n) => `<p>${escape(n)}</p>`).join("")}<div style="break-after:page"></div>${body}</html>`;
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "msedge" });
  try {
    const page = await browser.newPage();
    await page.setContent(html);
    writeFileSync(`${NAME}.pdf`, await page.pdf({ format: "Letter", margin: { top: "0.8in", bottom: "0.8in", left: "0.9in", right: "0.9in" } }));
  } finally {
    await browser.close();
  }
}

// ------------------------------------------------------------------------------------------------
// Word
// ------------------------------------------------------------------------------------------------
function makeWord() {
  const links = [];
  const run = (text, style = "") => `<w:r>${style}<w:t xml:space="preserve">${escape(text)}</w:t></w:r>`;
  const inline = (line) =>
    pieces(line)
      .map(({ text, url }) => {
        if (!url) return run(text);
        links.push({ id: `link${links.length + 1}`, type: "hyperlink", target: url, external: true });
        return `<w:hyperlink r:id="${links.at(-1).id}">${run(text, '<w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr>')}</w:hyperlink>`;
      })
      .join("");
  const paragraph = (line, style) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ""}${inline(line)}</w:p>`;
  const bullet = (line) => `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${inline(line)}</w:p>`;
  const body = [
    paragraph(PRACTICE_TITLE, "Title"),
    paragraph(NOTE),
    paragraph("Contents"),
    ...inContents.map((n) => paragraph(n)),
    ...writeUps.flatMap(({ heading, lines }) => [paragraph(heading, "Heading1"), ...lines.map((l) => (isBullet(l) ? bullet(l.slice(2)) : paragraph(l)))]),
  ].join("");
  const space = `xmlns:w="${OFFICE}/wordprocessingml/2006/main" xmlns:r="${OFFICE}/officeDocument/2006/relationships"`;
  const type = "application/vnd.openxmlformats-officedocument.wordprocessingml";
  const style = (id, name, size) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:pPr><w:spacing w:before="240" w:after="60"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  writeFileSync(
    `${NAME}.docx`,
    zip({
      "[Content_Types].xml": `${XML}<Types xmlns="${OFFICE}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${type}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${type}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${type}.numbering+xml"/></Types>`,
      "_rels/.rels": relationships([{ id: "rId1", type: "officeDocument", target: "word/document.xml" }]),
      "word/document.xml": `${XML}<w:document ${space}><w:body>${body}</w:body></w:document>`,
      "word/_rels/document.xml.rels": relationships([{ id: "rId1", type: "styles", target: "styles.xml" }, { id: "rId2", type: "numbering", target: "numbering.xml" }, ...links]),
      "word/styles.xml": `${XML}<w:styles ${space}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${style("Title", "Title", 40)}${style("Heading1", "heading 1", 30)}</w:styles>`,
      "word/numbering.xml": `${XML}<w:numbering ${space}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    }),
  );
}

// ------------------------------------------------------------------------------------------------
// Excel and CSV: one row per club, and a few questions with their own column
// ------------------------------------------------------------------------------------------------
const COLUMNS = ["Club", "Sponsor", "Information", "Service hours", "Travel", "Dues"];

function toRow({ heading, lines }) {
  const row = Object.fromEntries(COLUMNS.map((c) => [c, ""]));
  row.Club = heading;
  const information = [];
  for (const line of lines) {
    const [, label, rest] = /^(Sponsor|Teachers?|Directors?|Coach|Head coach|Service hours|Travel|Dues): (.*)$/.exec(line) ?? [];
    const column = COLUMNS.includes(label) ? label : label ? "Sponsor" : null;
    // "Service hours: No. Travel: No. Dues: None." stays together.
    if (column && !row[column] && !/\. (?:Travel|Dues): /.test(rest)) row[column] = rest;
    else information.push(line);
  }
  row.Information = information.join("\n");
  return COLUMNS.map((c) => row[c]);
}
const rows = [[PRACTICE_TITLE], [NOTE], COLUMNS, ...PRACTICE_CLUBS.map(toRow)];

function makeExcel() {
  const cellName = (row, column) => `${String.fromCharCode(65 + column)}${row + 1}`;
  const sheet = (table, links = []) =>
    `${XML}<worksheet xmlns="${OFFICE}/spreadsheetml/2006/main" xmlns:r="${OFFICE}/officeDocument/2006/relationships"><cols><col min="1" max="2" width="30" customWidth="1"/><col min="3" max="3" width="90" customWidth="1"/><col min="4" max="6" width="30" customWidth="1"/></cols><sheetData>${table
      .map((row, r) => `<row r="${r + 1}">${row.map((text, c) => (text ? `<c r="${cellName(r, c)}" s="1" t="inlineStr"><is><t xml:space="preserve">${escape(text)}</t></is></c>` : "")).join("")}</row>`)
      .join("")}</sheetData>${links.length ? `<hyperlinks>${links.map((l) => `<hyperlink ref="${l.cell}" r:id="${l.id}"/>`).join("")}</hyperlinks>` : ""}</worksheet>`;
  // A linked name: in a spreadsheet the address belongs to the whole cell.
  const links = [];
  const table = rows.map((row, r) =>
    row.map((text, c) => {
      const url = [...text.matchAll(LINK)][0]?.[2];
      if (url) links.push({ id: `link${links.length + 1}`, cell: cellName(r, c), type: "hyperlink", target: url, external: true });
      return text.replace(LINK, "$1");
    }),
  );
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  writeFileSync(
    `${NAME}.xlsx`,
    zip({
      "[Content_Types].xml": `${XML}<Types xmlns="${OFFICE}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${type}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/></Types>`,
      "_rels/.rels": relationships([{ id: "rId1", type: "officeDocument", target: "xl/workbook.xml" }]),
      "xl/workbook.xml": `${XML}<workbook xmlns="${OFFICE}/spreadsheetml/2006/main" xmlns:r="${OFFICE}/officeDocument/2006/relationships"><sheets><sheet name="Clubs" sheetId="1" r:id="rId1"/><sheet name="Old list" sheetId="2" state="hidden" r:id="rId2"/></sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": relationships([{ id: "rId1", type: "worksheet", target: "worksheets/sheet1.xml" }, { id: "rId2", type: "worksheet", target: "worksheets/sheet2.xml" }, { id: "rId3", type: "styles", target: "styles.xml" }]),
      "xl/worksheets/sheet1.xml": sheet(table, links),
      "xl/worksheets/_rels/sheet1.xml.rels": relationships(links),
      "xl/worksheets/sheet2.xml": sheet([["Club", "Sponsor", "Information"], ["Yo-yo Club", "Nobody", "This club ended years ago. This tab is hidden, so it isn't read unless you tick it."]]),
      "xl/styles.xml": `${XML}<styleSheet xmlns="${OFFICE}/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`,
    }),
  );
}

function makeCsv() {
  const quote = (text) => (/[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
  const plain = (text) => text.replace(LINK, (_, words, url) => `${words} (${url.replace(/^mailto:/, "")})`);
  // The mark at the start makes Excel read it as UTF-8.
  writeFileSync(`${NAME}.csv`, `\ufeff${rows.map((row) => row.map((text) => quote(plain(text))).join(",")).join("\r\n")}\r\n`);
}

mkdirSync(FOLDER, { recursive: true });
makeWord();
makeExcel();
makeCsv();
await makePdf();
console.log(`Made ${NAME}.pdf, .docx, .xlsx and .csv (${PRACTICE_CLUBS.length} entries).`);
