// The parts of an .xlsx file that spreadsheet readers leave out: links behind cells (a teacher's
// email behind their name) and which tabs are hidden. An .xlsx file is a zip of small XML files;
// this gets their text and works out the rest.

export type SheetExtras = {
  name: string;
  hidden: boolean;
  /** Link targets by cell, "row,column" counting from 0. */
  links: Map<string, string>;
};

/** The files inside the zip that `sheetExtras` needs. */
export const isExtrasFile = (path: string) =>
  path === "xl/workbook.xml" || path === "xl/_rels/workbook.xml.rels" || /^xl\/worksheets\/(?:_rels\/)?[^/]+\.xml(?:\.rels)?$/.test(path);

/** "C2" -> [1, 2] (row, column from 0) */
export function cellPosition(ref: string): [number, number] | null {
  const match = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(ref.split(":")[0] ?? "");
  if (!match) return null;
  const column = [...match[1]!.toUpperCase()].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;
  return [Number(match[2]) - 1, column];
}

const parse = (xml: string) => new DOMParser().parseFromString(xml, "application/xml");

// Tag names may carry a prefix ("x:sheet"), so match on the part after it.
const elements = (root: Document | Element, name: string) => Array.from(root.getElementsByTagName("*")).filter((e) => e.localName === name);

const relationId = (element: Element) =>
  Array.from(element.attributes).find((a) => a.localName === "id" && a.name !== "id")?.value ?? "";

function relations(xml: string | undefined): Map<string, string> {
  if (!xml) return new Map();
  return new Map(elements(parse(xml), "Relationship").map((r) => [r.getAttribute("Id") ?? "", r.getAttribute("Target") ?? ""]));
}

export function sheetExtras(files: Record<string, string>): SheetExtras[] {
  const workbook = files["xl/workbook.xml"];
  if (!workbook) return [];
  const targets = relations(files["xl/_rels/workbook.xml.rels"]);

  return elements(parse(workbook), "sheet").map((sheet) => {
    const file = (targets.get(relationId(sheet)) ?? "").replace(/^\/?xl\//, "").replace(/^.*?worksheets\//, "");
    const xml = files[`xl/worksheets/${file}`];
    const links = new Map<string, string>();
    if (xml) {
      const document = parse(xml);
      const urls = relations(files[`xl/worksheets/_rels/${file}.rels`]);
      for (const link of elements(document, "hyperlink")) {
        const at = cellPosition(link.getAttribute("ref") ?? "");
        const url = urls.get(relationId(link));
        if (at && url) links.set(at.join(), url);
      }
      // =HYPERLINK("mailto:ms.patel@school.org", "Ms. Patel")
      for (const formula of elements(document, "f")) {
        const url = /^\s*HYPERLINK\(\s*"([^"]+)"/i.exec(formula.textContent ?? "")?.[1];
        const at = cellPosition(formula.parentElement?.getAttribute("r") ?? "");
        if (at && url) links.set(at.join(), url);
      }
    }
    const state = sheet.getAttribute("state");
    return { name: sheet.getAttribute("name") ?? "", hidden: state === "hidden" || state === "veryHidden", links };
  });
}
