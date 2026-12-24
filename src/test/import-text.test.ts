import { redact, STUDENT_EMAIL_REMOVED } from "@/lib/import/redact";
import { cellText, fillMergedCells, htmlToLines, joinParts, pdfPageToLines, readableLink, tableToLines, tidyLine, withLink, type PdfPiece } from "@/lib/import/text-lines";
import { cellPosition, sheetExtras } from "@/lib/import/xlsx-links";
import { cleanLink, cleanText, cutText, storable, storableText } from "@/lib/import/clean-text";

const SCHOOL = { staff: ["naperville203.org"], student: ["stu.naperville203.org"] };

describe("private details are taken out before anything is sent", () => {
  it("removes student emails and keeps teachers'", () => {
    const r = redact("Mr. Lee (teacher@naperville203.org), Avery Stone (avery.stone@stu.naperville203.org)", SCHOOL);
    expect(r.text).toBe(`Mr. Lee (teacher@naperville203.org), Avery Stone (${STUDENT_EMAIL_REMOVED})`);
    expect(r).toMatchObject({ studentEmails: 1, personalEmails: 0, phones: 0 });
  });
  it.each([
    "sam@stu.otherschool.org",
    "sam@students.otherschool.org",
    "Sam.Lee @stu.naperville203.org",
    "sam.lee@STU.NAPERVILLE203.ORG",
    "sam.lee@stu.",
  ])("recognizes %s as a student's", (email) => {
    const r = redact(`Write to ${email} to join`, SCHOOL);
    expect(r.text).toBe(`Write to ${STUDENT_EMAIL_REMOVED} to join`);
  });
  it("removes personal emails and phone numbers, but keeps how to join a Remind group", () => {
    const r = redact("Email clubexample@gmail.com or call (630) 555-0142\nRemind: text @kites to 630-555-0100", SCHOOL);
    expect(r.text).toBe("Email [personal email removed] or call [phone number removed]\nRemind: text @kites to 630-555-0100");
    expect(r).toMatchObject({ personalEmails: 1, phones: 1 });
  });
  it("leaves dates, prices and school years alone", () => {
    const text = "2026-2027 season, 9/8/2026, $15, Room 214, 3:15-4:15, zip 60540-1234";
    expect(redact(text, SCHOOL).text).toBe(text);
  });
  it("gives the same result when it runs twice", () => {
    const once = redact("a@stu.naperville203.org b@gmail.com 630-555-0142", SCHOOL).text;
    expect(redact(once, SCHOOL).text).toBe(once);
  });
});

describe("links behind words", () => {
  it("writes the address after the words", () => {
    expect(withLink("Ms. Patel", "mailto:ms.patel@school.org?subject=Hi")).toBe("Ms. Patel (link: ms.patel@school.org)");
    expect(withLink("ms.patel@school.org", "mailto:ms.patel@school.org")).toBe("ms.patel@school.org");
  });
  it("unwraps Google Docs links and ignores ones that aren't pages or emails", () => {
    expect(readableLink("https://www.google.com/url?q=https://example.org/join%3Fa%3D1&sa=D")).toBe("https://example.org/join?a=1");
    expect(readableLink("#heading=h.1")).toBeNull();
    expect(readableLink("javascript:alert(1)")).toBeNull();
  });
  it("turns a loose web address into a full link, and refuses anything else", () => {
    expect(cleanLink("www.example.org/join).")).toBe("https://www.example.org/join");
    expect(cleanLink("https://example.org/a?b=1")).toBe("https://example.org/a?b=1");
    for (const bad of ["", "javascript:alert(1)", "someone@example.org", "see the office", "code kite4me"]) expect(cleanLink(bad)).toBeNull();
  });
});

describe("PDF pages", () => {
  const piece = (str: string, x: number, y: number, width = str.length * 5): PdfPiece => ({ str, x, y, width, height: 10, fontSize: 10 });
  it("joins pieces on the same line and keeps the stored order", () => {
    expect(pdfPageToLines([piece("Kite", 50, 700), piece(" ", 70, 700), piece("Club", 75, 700), piece("Tuesdays", 50, 680)])).toEqual(["Kite Club", "Tuesdays"]);
  });
  it("separates columns", () => {
    expect(pdfPageToLines([piece("Sponsor", 50, 700), piece("Mr. Lee", 300, 700)])).toEqual(["Sponsor | Mr. Lee"]);
  });
  it("adds an email that is only a link behind a name", () => {
    const lines = pdfPageToLines([piece("Mr. Rivera", 50, 700)], [{ url: "mailto:coach@naperville203.org", bounds: { x: 49, y: 697, width: 52, height: 13 } }]);
    expect(lines).toEqual(["Mr. Rivera (link: coach@naperville203.org)"]);
  });
});

describe("Word documents", () => {
  it("keeps headings, lists and links", () => {
    expect(htmlToLines('<h1>Kite Club</h1><p>Sponsor: <a href="mailto:teacher@naperville203.org">Mr. Lee</a></p><ul><li>Build<ul><li>Box kite</li></ul></li><li>Fly</li></ul>')).toEqual([
      "# Kite Club",
      "Sponsor: Mr. Lee (link: teacher@naperville203.org)",
      "- Build",
      "  - Box kite",
      "- Fly",
    ]);
  });
  it("labels the answers of a table with column names", () => {
    const html = "<table><tr><th>Club</th><th>Sponsor</th><th>Room</th></tr><tr><td>Kite Club</td><td>Mr. Lee</td><td>214</td></tr></table>";
    expect(htmlToLines(html)).toEqual(["Club | Sponsor | Room", "Club: Kite Club", "Sponsor: Mr. Lee", "Room: 214"]);
  });
});

describe("spreadsheets", () => {
  it("labels every answer and marks each row", () => {
    const rows = [["Club", "Teacher", "When"], ["Kite Club", "Mr. Lee", "Tuesdays\n3:15 PM"], ["", "", ""], ["Chess", "", "Fridays"]];
    expect(tableToLines(rows)).toEqual(["Club | Teacher | When", "--- Row 2 ---", "Club: Kite Club", "Teacher: Mr. Lee", "When: Tuesdays", "3:15 PM", "--- Row 4 ---", "Club: Chess", "When: Fridays"]);
  });
  it("finds the column names under a title", () => {
    const rows = [["Our clubs", "", ""], ["Club", "Teacher", "Room"], ["Kite Club", "Mr. Lee", "214"]];
    expect(tableToLines(rows)).toContain("Teacher: Mr. Lee");
  });
  it("writes times and dates the way people do", () => {
    expect(cellText(new Date(Date.UTC(1899, 11, 30, 15, 15)))).toBe("3:15 PM");
    expect(cellText(new Date(Date.UTC(1899, 11, 30, 0, 5)))).toBe("12:05 AM");
    expect(cellText(new Date(Date.UTC(2026, 8, 8)))).toBe("September 8, 2026");
    expect(cellText(true)).toBe("Yes");
    expect(cellText(0.1 + 0.2)).toBe("0.3");
    expect(cellText(null)).toBe("");
  });
  it("repeats a merged cell for every row it covers, but not a title across columns", () => {
    const rows = [["STEM", "Kite"], ["", "Chess"], ["Title", ""]];
    expect(fillMergedCells(rows, [[[0, 0], [1, 0]], [[2, 0], [2, 1]]])).toEqual([["STEM", "Kite"], ["STEM", "Chess"], ["Title", ""]]);
  });
  it("finds hidden tabs and links in an Excel file", () => {
    const files = {
      "xl/workbook.xml": '<workbook xmlns:r="r"><sheets><sheet name="Clubs" sheetId="1" r:id="rId1"/><sheet name="Old" sheetId="2" state="hidden" r:id="rId2"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
      "xl/worksheets/sheet1.xml": '<worksheet xmlns:r="r"><hyperlinks><hyperlink ref="B2" r:id="rId9"/></hyperlinks></worksheet>',
      "xl/worksheets/_rels/sheet1.xml.rels": '<Relationships><Relationship Id="rId9" Target="mailto:teacher@naperville203.org"/></Relationships>',
      "xl/worksheets/sheet2.xml": "<worksheet/>",
    };
    const [clubs, old] = sheetExtras(files);
    expect(clubs).toMatchObject({ name: "Clubs", hidden: false });
    expect([...clubs!.links]).toEqual([["1,1", "mailto:teacher@naperville203.org"]]);
    expect(old).toMatchObject({ name: "Old", hidden: true });
    expect(cellPosition("AA10")).toEqual([9, 26]);
  });
});

describe("tidying", () => {
  it("makes every kind of bullet the same and drops invisible characters", () => {
    expect(tidyLine("\u2605  Build\u00a0kites\u200b")).toBe("- Build kites");
    expect(tidyLine("\u2794 Fly them")).toBe("- Fly them");
  });
  it("names pages, and skips empty ones", () => {
    expect(joinParts([{ label: "Page 1", lines: ["Kites"] }, { label: "Page 2", lines: [] }, { label: "", lines: ["Chess"] }])).toBe("=== Page 1 ===\nKites\nChess");
  });
  it("removes the marks for private details, and sentences with a blank nobody filled in", () => {
    expect(cleanText("Email us at [student email removed].\nBring a coat.")).toBe("Email us.\nBring a coat.");
    expect(cleanText("Contact Ms. Patel or Sam ([student email removed]) in Room 204.")).toBe("Contact Ms. Patel or Sam in Room 204.");
    expect(cleanText("Dues: $[amount]\nBring lunch. Travel: [Yes/No]")).toBe("Bring lunch.");
    expect(cleanText("Join with code [kite4me]")).toBe("Join with code [kite4me]");
  });
  it("cuts a long text after a whole sentence", () => {
    const words = (n: number) => (t: string) => t.split(/\s+/).length <= n;
    expect(cutText("One two three. Four five six. Seven eight.", words(6))).toEqual(["One two three. Four five six.", "Seven eight."]);
    expect(cutText("Ask Ms. Patel about kites. Then come.", words(5))).toEqual(["Ask Ms. Patel about kites.", "Then come."]);
    expect(cutText("one two three four", words(2))).toEqual(["one two", "three four"]);
    expect(cutText("short", words(5))).toEqual(["short", ""]);
  });
});

describe("characters the database refuses", () => {
  it("takes them out and keeps everything else", () => {
    expect(storableText("Kite\u0000 Club\r\nTab\there \ud83e\ude81 \ud83e!\u001f")).toBe("Kite Club\nTab\there \ud83e\ude81 !");
  });
  it("works on every text inside an object", () => {
    expect(storable({ name: "a\u0000b", list: ["C:\\u0000", null, 3], none: null })).toEqual({ name: "ab", list: ["C:\\u0000", null, 3], none: null });
  });
});
