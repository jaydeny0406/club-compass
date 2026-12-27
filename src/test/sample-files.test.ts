// The files in samples/ are the same made-up directory in four formats. Opening each one has to
// lead to the same clubs with the same answers.
import { readFileSync } from "node:fs";
import { practiceReader } from "@/features/import/practice-reader";
import { isPracticeText } from "@/features/import/practice-marker";
import { checkReading, type CheckedReading } from "@/lib/import/check-reading";
import { planClubs, textOfRanges } from "@/lib/import/outline";
import { readDocument } from "@/lib/import/read-document";
import { redact } from "@/lib/import/redact";
import { joinParts } from "@/lib/import/text-lines";
import type { SchoolFacts } from "@/lib/import/types";

// Tests run outside a browser, where this package would load a version made for servers.
vi.mock("mammoth", async () => vi.importActual("mammoth/mammoth.browser.js"));

// Opening real files takes a second, and longer while the computer is busy with other checks.
vi.setConfig({ testTimeout: 30_000 });

const FORMATS = ["PERFORMING_ARTS", "RECREATION", "CLUB", "ACADEMIC_TEAM", "SERVICE_ORGANIZATION", "OTHER"];
const CATEGORIES = ["ARTS", "RECREATION", "LANGUAGE_CULTURE", "HUMANITIES", "STEM", "SERVICE_LEADERSHIP", "MISCELLANEOUS"];
const school: SchoolFacts = {
  timeZone: "America/Chicago",
  today: "2026-12-23",
  yearStart: "2026-08-12",
  yearEnd: "2027-05-28",
  staffDomains: ["naperville203.org"],
  studentDomains: ["stu.naperville203.org"],
  formats: FORMATS.map((code) => ({ id: code, code })),
  categories: CATEGORIES.map((code) => ({ id: code, code })),
};

async function importSample(extension: string) {
  const name = `practice-club-directory.${extension}`;
  const opened = await readDocument(new File([new Uint8Array(readFileSync(`samples/${name}`))], name));
  const { text, studentEmails } = redact(joinParts(opened.parts.filter((p) => !p.hidden)), { staff: school.staffDomains, student: school.studentDomains });
  const lines = text.split("\n");
  const { clubs, leftOut } = planClubs((await practiceReader.outline(lines)).outline, lines);
  const checked: CheckedReading[] = [];
  for (const club of clubs) {
    const { reading } = await practiceReader.readClub({ name: club.name, text: textOfRanges(lines, club.ranges) });
    checked.push(checkReading(reading, textOfRanges(lines, club.ranges), club.name, school));
  }
  return { opened, text, studentEmails, checked, leftOut };
}

describe.each(["pdf", "docx", "xlsx", "csv"])("the practice directory as .%s", (extension) => {
  it("gives the nine clubs, and says what was left out", async () => {
    const { opened, text, studentEmails, checked, leftOut } = await importSample(extension);
    expect(isPracticeText(text)).toBe(true);
    expect(studentEmails).toBe(1);
    expect(text).not.toMatch(/@stu\./);
    expect(checked.map((c) => c.answers.name)).toEqual([
      "Bands", "Board Game Guild", "Cooking Around the World", "Debate Workshop", "Kite Club", "Morning Math League", "Recycling Crew", "Science Olympiad", "Stargazers",
    ]);
    expect(leftOut).toEqual(expect.arrayContaining([{ name: "Girls' Golf", reason: "SPORT" }, { name: "Juggling Club", reason: "LISTED_ONLY" }, { name: "Starting a New Club", reason: "OTHER" }]));
    expect(opened.parts.filter((p) => p.hidden).map((p) => p.label)).toEqual(extension === "xlsx" ? ["Tab: Old list"] : []);
  });

  it("gives the same answers, teachers and notes as the PDF", async () => {
    const [sample, pdf] = [await importSample(extension), await importSample("pdf")];
    // A quote is the document's own line, which can be broken differently.
    const comparable = ({ checked }: typeof sample) => checked.map(({ answers, teachers, notices }) => ({ answers, teachers, notices: notices.map((n) => ({ ...n, quote: null })) }));
    expect(comparable(sample)).toEqual(comparable(pdf));
  });
});

it("finds the address behind a teacher's linked name", async () => {
  const { checked } = await importSample("xlsx");
  expect(checked.find((c) => c.answers.name === "Board Game Guild")?.teachers).toEqual([{ name: "Mr. Rivera", title: null, email: "coach@naperville203.org", include: true }]);
});
