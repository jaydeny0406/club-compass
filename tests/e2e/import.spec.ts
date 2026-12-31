import { expect, test, type Page } from "@playwright/test";
import { practiceText } from "../../src/features/import/practice-reader";
import { removeTestData } from "./test-data";
import { ACCOUNTS, pickTime, signIn } from "./helpers";

// The whole club import with the made-up practice directory: an administrator uploads it, settles
// what is unclear and publishes; the right teachers find their clubs, and students see them.
// Tests run in order and share the database state. The club names carry a stamp, so clubs that
// are already on this computer's site don't get in the way and are never changed.
test.describe.configure({ mode: "serial" });

const STAMP = Date.now().toString(36);
const named = (club: string) => `${club} ${STAMP}`;
const importIds: string[] = [];

test.afterAll(() => removeTestData(STAMP, importIds));

const card = (page: Page, club: string) => page.getByRole("article", { name: named(club), exact: true });

async function chooseFile(page: Page, file: Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0]) {
  await signIn(page, ACCOUNTS.admin, "/s/nnhs/admin/import");
  await expect(page.getByRole("heading", { name: "Import clubs from a document" })).toBeVisible();
  await page.locator("input[type=file]").setInputFiles(file);
  await expect(page.getByText(/^Found /)).toBeVisible({ timeout: 45_000 });
}

const practiceFile = (name: string) => ({ name: `${name} ${STAMP}.txt`, mimeType: "text/plain", buffer: Buffer.from(practiceText(STAMP)) });

async function readDocument(page: Page) {
  await page.getByRole("button", { name: "Read this document" }).click();
  await page.waitForURL(/\/admin\/import\/[0-9a-f-]{36}/, { timeout: 45_000 });
  importIds.push(/import\/([0-9a-f-]{36})/.exec(page.url())![1]!);
  await expect(page.getByRole("heading", { name: "Check the clubs" })).toBeVisible({ timeout: 60_000 });
}

/** The site may already have clubs with names like these ("Science Olympiad"). */
async function allAreDifferentClubs(page: Page) {
  const different = page.getByRole("button", { name: /^No, it’s a different club/ });
  const asked = await different.count();
  for (let left = asked; left > 0; left -= 1) {
    await different.first().click();
    await expect(different).toHaveCount(left - 1);
  }
  return asked;
}

test("an administrator uploads the directory, settles what is unclear and publishes", async ({ page }) => {
  await chooseFile(page, practiceFile("Clubs"));
  await expect(page.getByText(/^Found /)).toContainText("1 student email");
  await page.getByText("See the text that will be read").click();
  await expect(page.locator("pre")).toContainText("[student email removed]");

  // Student emails never leave the browser.
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") sent.push(request.postData() ?? "");
  });
  await readDocument(page);
  expect(sent.join("\n")).toContain(named("Kite Club"));
  expect(sent.join("\n")).not.toContain("@stu.");

  // At least "Science Olympiad", which the demo site has.
  expect(await allAreDifferentClubs(page)).toBeGreaterThan(0);

  // Two things to settle: a misspelled teacher email, and a date that can't be right.
  const debate = card(page, "Debate Workshop");
  await expect(debate).toContainText("No teacher yet");
  await debate.getByRole("button", { name: /^Use mrs\.okafor@naperville203\.org/ }).click();
  await expect(debate.getByText(/looks misspelled/)).toHaveCount(0);
  await expect(debate).toContainText("Mrs. Okafor");
  await expect(debate).toContainText("Feb 14, 2027 is a Sunday");
  await debate.getByRole("button", { name: /^Leave it out/ }).click();
  await expect(page.locator("#ready").getByRole("article", { name: named("Debate Workshop") })).toBeVisible();

  await expect(card(page, "Morning Math League")).toContainText("The document mixes morning and afternoon here.");
  await card(page, "Morning Math League").getByRole("button", { name: /^Looks right/ }).click();
  await expect(page.locator("#look")).toHaveCount(0);

  // Dues have no place on a page, so the administrator is told about them.
  const kites = card(page, "Kite Club");
  await kites.getByText("In the document, but not on the page (4)").click();
  await expect(kites).toContainText("Dues: $15 per year for kite materials.");

  // This one can't be published: the document never says when it meets.
  await expect(card(page, "Recycling Crew").getByRole("link", { name: /^Meeting schedule/ })).toBeVisible();
  await card(page, "Recycling Crew").getByRole("button", { name: /^Let the teacher finish it/ }).click();
  await expect(page.locator("#incomplete")).toHaveCount(0);

  await card(page, "Science Olympiad").getByRole("button", { name: /^Skip/ }).click();
  await expect(page.locator("#skipped")).toContainText("Skipped (1)");

  // The category was chosen for the document, so it can be changed here.
  const cooking = card(page, "Cooking Around the World");
  await cooking.getByRole("button", { name: /^Change name, category or teachers/ }).click();
  await cooking.getByLabel("Main category").selectOption({ label: "Recreation" });
  await expect(cooking.locator("header")).toContainText("Recreation");

  // Nothing in the document disappears silently, and sports are never added.
  const leftOut = page.getByRole("region", { name: "Left out" });
  await expect(leftOut).toContainText(named("Girls' Golf"));
  await expect(leftOut).toContainText(named("Juggling Club"));

  await page.getByRole("button", { name: "Publish 7 clubs" }).click();
  await expect(page.getByRole("heading", { name: "What was added" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("7 published, 1 given to their teachers to finish, 1 not added.")).toBeVisible();
});

test("a teacher finds only their own clubs, and confirms a page", async ({ page }) => {
  await signIn(page, ACCOUNTS.teacher, "/s/nnhs/staff/activities");
  const published = page.getByRole("region", { name: /^Published/ });
  await expect(published.getByRole("heading", { name: named("Kite Club") })).toBeVisible();
  await expect(published.getByRole("heading", { name: named("Morning Math League") })).toBeVisible();
  await expect(page.getByRole("heading", { name: named("Bands") })).toHaveCount(0);

  const kites = page.getByRole("listitem").filter({ hasText: named("Kite Club") });
  await kites.getByRole("link", { name: /^Filled in from a school document/ }).click();
  await expect(page.getByText("Please check this page")).toBeVisible({ timeout: 45_000 });
  // Only administrators choose who can edit.
  await expect(page.getByText(/^Who can edit/)).toHaveCount(0);
  await page.getByRole("button", { name: "Everything is up to date" }).click();
  await expect(page.getByText("Thanks! Marked as up to date.")).toBeVisible();

  await page.goto("/s/nnhs/staff/activities");
  await expect(kites.getByRole("link", { name: /^Edit/ })).toBeVisible();
  await expect(kites.getByRole("link", { name: /^Filled in from a school document/ })).toHaveCount(0);
});

test("a teacher adds what the document left out", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor, "/s/nnhs/staff/activities");
  // The unfinished club waits as a draft.
  await expect(page.getByRole("region", { name: /^Drafts/ }).getByRole("heading", { name: named("Recycling Crew") })).toBeVisible();

  const stars = page.getByRole("listitem").filter({ hasText: named("Stargazers") });
  await stars.getByRole("link", { name: "Add when your meetings end." }).click();
  const meetings = page.getByRole("list", { name: "Meeting times" });
  await expect(meetings).toContainText("No end time yet.", { timeout: 45_000 });
  await meetings.getByRole("button", { name: /^Edit/ }).click();
  await pickTime(meetings.getByRole("form"), "End time", "8:30 PM");
  await expect(meetings.getByTestId("row-save-status")).toHaveText("Saved");
  await meetings.getByRole("button", { name: "Done" }).click();
  await expect(meetings).toContainText("7:00–8:30 PM");
  await expect(meetings).not.toContainText("No end time yet.");
});

test("an administrator changes who can edit a page", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin, "/s/nnhs/admin/activities");
  const debate = page.getByRole("row").filter({ hasText: named("Debate Workshop") });
  // This teacher has never signed in, and gets access when they do.
  await expect(debate).toContainText("mrs.okafor@naperville203.org");
  await expect(debate).toContainText("Not invited yet");

  await page.getByRole("row").filter({ hasText: named("Kite Club") }).getByRole("link", { name: /^Edit/ }).click();
  const panel = page.locator("details", { hasText: "Who can edit" });
  await panel.getByText("Who can edit (1)").click({ timeout: 45_000 });
  await expect(panel).toContainText(ACCOUNTS.teacher);
  const email = panel.getByLabel("Add a teacher by school email");
  await email.fill(ACCOUNTS.student);
  await panel.getByRole("button", { name: "Add teacher" }).click();
  await expect(panel.getByRole("alert")).toContainText("is not a staff email address at this school.");
  await email.fill(ACCOUNTS.coach);
  await panel.getByRole("button", { name: "Add teacher" }).click();
  await expect(panel).toContainText("Who can edit (2)");

  page.once("dialog", (dialog) => dialog.accept());
  await panel.getByRole("button", { name: "Remove Mr. Rivera" }).click();
  await expect(panel).toContainText("Who can edit (1)");
});

test("students find the clubs and see what the document says", async ({ page }) => {
  await signIn(page, ACCOUNTS.student, "/s/nnhs/explore?q=jazz");
  // "Jazz" is one of the groups in the document's write-up of the bands.
  await expect(page.getByRole("link", { name: named("Bands") })).toBeVisible();

  await page.goto(`/s/nnhs/explore?q=${encodeURIComponent(named("Kite Club"))}`);
  await page.getByRole("link", { name: named("Kite Club") }).click();
  // The page's own title (level 1): the card in Explore has the same name.
  await expect(page.getByRole("heading", { level: 1, name: named("Kite Club") })).toBeVisible({ timeout: 45_000 });
  // What the club does during the year is part of the summary.
  const about = page.getByRole("region", { name: "About Our Club" });
  await expect(about.getByRole("listitem").filter({ hasText: /kite/i })).toHaveCount(3);
  await expect(about).toContainText("service hours");
  await expect(page.getByRole("region", { name: "Meeting details" })).toContainText("Tuesdays, 3:15–4:15 PM");
  await expect(page.locator("main")).not.toContainText("$15");
  const contact = page.getByRole("region", { name: "Club leadership" });
  await expect(contact).toContainText("teacher@naperville203.org");
  // A student leader's name is shown, never their email.
  await expect(contact).toContainText("Avery Stone · President");
  await expect(page.locator("main")).not.toContainText("@stu.");
  await expect(page.locator("main")).not.toContainText("removed]");
});

test("uploading the same document again changes nothing", async ({ page }) => {
  await chooseFile(page, practiceFile("Clubs again"));
  await readDocument(page);
  await expect(page.locator("#same")).toContainText("Nothing new (8)");
  await expect(page.locator("#ready")).toHaveCount(0);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /^Remove this import/ }).click();
  await expect(page.getByRole("heading", { name: "Import clubs from a document" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(`Clubs again ${STAMP}.txt`)).toHaveCount(0);
  // The published clubs are still there.
  await page.goto("/s/nnhs/admin/activities?show=published");
  await expect(page.getByRole("row").filter({ hasText: STAMP })).toHaveCount(7);
});

test("a real PDF is opened in the browser, and its import can be removed", async ({ page }) => {
  await chooseFile(page, "samples/practice-club-directory.pdf");
  await expect(page.getByText(/^Found /)).toContainText("5 pages");
  await readDocument(page);
  await expect(page.getByText("practice-club-directory.pdf", { exact: true })).toBeVisible();
  // Counts closed groups too: this computer's site may already have these clubs ("Nothing new").
  await expect(page.locator("article")).toHaveCount(9);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: /^Remove this import/ }).click();
  await expect(page.getByRole("heading", { name: "Import clubs from a document" })).toBeVisible({ timeout: 30_000 });
});
