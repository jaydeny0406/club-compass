import { expect, test, type Page } from "@playwright/test";
import { removeTestData } from "./test-data";
import { ACCOUNTS, pickTime, signIn } from "./helpers";

// One staff -> admin -> student loop. Tests run in order and share the database state.
test.describe.configure({ mode: "serial" });

const STAMP = Date.now().toString(36);
const NAME = `Chess Club ${STAMP}`;
let editUrl = "";

test.afterAll(() => removeTestData(STAMP));

async function waitForSave(page: Page) {
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 15_000 });
}

async function goToStep(page: Page, step: number) {
  await page.goto(`${editUrl}?step=${step}`);
  await expect(page.getByText(`Step ${step} of 7`)).toBeVisible();
  // Wait for the form to hydrate before typing (steps 4 and 7 have no question form).
  if (![4, 7].includes(step)) await expect(page.locator("form[data-ready=true]").last()).toBeAttached();
}

test("staff sees only the activities they maintain", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto("/s/nnhs/staff/activities");
  const published = page.getByRole("region", { name: /^Published/ });
  await expect(published.getByRole("heading", { name: "Science Olympiad" })).toBeVisible();
  await expect(published.getByRole("heading", { name: "Science Bowl" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Key Club" })).toHaveCount(0);
});

test("staff creates a draft and it autosaves", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto("/s/nnhs/staff/activities/new");
  await page.getByLabel("Official activity name").fill(NAME);
  await page.getByLabel("Activity format").selectOption({ label: "Club" });
  await page.getByLabel("Main category").selectOption({ label: "Recreation" });
  await page.getByRole("button", { name: "Create draft and continue" }).click();
  // The first visit to the editor can compile slowly in dev mode.
  await expect(page.getByText("Draft created.")).toBeVisible({ timeout: 45_000 });
  editUrl = page.url().split("?")[0]!;

  // Drafts are listed first, apart from published activities.
  await page.goto("/s/nnhs/staff/activities");
  await expect(page.getByRole("region", { name: /^Drafts/ }).getByRole("heading", { name: NAME })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Published/ }).getByRole("heading", { name: NAME })).toHaveCount(0);
  const groups = await page.locator("section[data-group]").evaluateAll((els) => els.map((el) => el.getAttribute("data-group")));
  expect(groups.indexOf("drafts")).toBeLessThan(groups.indexOf("published"));

  await goToStep(page, 2);
  await page.getByLabel("Summary").fill("Play chess, learn openings, and compete in friendly tournaments.");
  await waitForSave(page);
  await expect(page.getByText("9 / 200 words")).toBeVisible();
  await page.getByLabel("What does a typical meeting or practice look like?").fill("Casual games, then a short lesson.");
  await page.getByLabel("Competitive", { exact: true }).check();
  await page.getByLabel("Recreational / for fun", { exact: true }).check();
  await page.getByRole("group", { name: /This activity is/ }).getByLabel(/^Team-based/).check();
  await page.getByRole("group", { name: "Can students earn service hours?" }).getByLabel("Yes").check();
  await waitForSave(page);

  // Draft persists across a reload, including several "Overall, this activity is" choices.
  await page.reload();
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await expect(page.getByLabel("Summary")).toHaveValue("Play chess, learn openings, and compete in friendly tournaments.");
  await expect(page.getByLabel("Competitive", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Recreational / for fun", { exact: true })).toBeChecked();
});

test("questionnaire validates answers and blocks submit until the essentials exist", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await goToStep(page, 3);
  await page.getByLabel(/^About how many games, meets/).fill("2.5");
  await expect(page.getByText("Enter a whole number.")).toBeVisible();
  await expect(page.getByTestId("save-status")).toContainText("Not saved yet");

  // Only the meeting schedule is missing: everything else is optional.
  await goToStep(page, 7);
  await expect(page.getByText("1 required answer is missing")).toBeVisible();
  await expect(page.getByRole("link", { name: /Meeting schedule/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit for review" })).toBeDisabled();
});

test("staff adds a schedule (auto-saved) and submits", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);

  await goToStep(page, 3);
  await expect(page.getByText("Hours per week: not known yet")).toBeVisible();
  // With no meetings yet the "Add a meeting time" form is already open, and saves itself once complete.
  const meeting = page.getByRole("form", { name: "Add a meeting time" });
  await meeting.getByRole("group", { name: "Days" }).getByLabel("Wed").check();
  await pickTime(meeting, "Start time", "3:30 PM");
  await pickTime(meeting, "End time", "4:30 PM");
  await meeting.getByLabel("Location").fill("Library");
  await expect(meeting.getByTestId("row-save-status")).toHaveText("Saved");
  await meeting.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("list", { name: "Meeting times" }).getByText("Wednesdays · 3:30–4:30 PM")).toBeVisible();
  // Nobody has to add up the hours.
  await expect(page.getByText("Hours per week: About 1 hr/week")).toBeVisible();

  // One box per sponsor: no typing names separated by commas.
  await goToStep(page, 5);
  await page.getByLabel("Name, teacher, coach or sponsor 1").fill("Ms. Patel");
  await page.getByLabel("Title (optional), teacher, coach or sponsor 1").fill("Sponsor");
  await page.getByRole("button", { name: "+ Add another teacher, coach or sponsor" }).click();
  await page.getByLabel("Name, teacher, coach or sponsor 2").fill("Mr. Lee");
  await page.getByLabel("Name, student leader 1").fill("Jordan K.");
  await page.getByLabel("Title (optional), student leader 1").fill("President");
  await page.getByLabel("School email (optional), student leader 1").fill("jordan.k@stu.naperville203.org");
  await waitForSave(page);
  await page.reload();
  await expect(page.getByLabel("Name, teacher, coach or sponsor 2")).toHaveValue("Mr. Lee");

  await goToStep(page, 6);
  await page.getByLabel("Open to anyone").check();
  await waitForSave(page);

  await goToStep(page, 7);
  await expect(page.getByText("All required answers are complete.")).toBeVisible();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Submitted for review.")).toBeVisible();
  await expect(page.getByText("Waiting for review").first()).toBeVisible();
});

test("admin reviews and publishes; student sees it", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/s/nnhs/admin/activities?show=review");
  const row = page.getByRole("row").filter({ hasText: NAME });
  await row.getByRole("link", { name: /Review/ }).click();
  await expect(page.getByRole("heading", { name: NAME })).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published. Students can see this activity now.")).toBeVisible();

  const studentContext = await browser.newContext();
  const student = await studentContext.newPage();
  await signIn(student, ACCOUNTS.student);
  await student.goto("/s/nnhs/explore");
  await student.getByRole("link", { name: NAME }).click();
  await expect(student).toHaveURL(/\/activities\//);
  await expect(student.getByRole("heading", { name: NAME })).toBeVisible();
  await expect(student.getByText("Play chess, learn openings, and compete in friendly tournaments.")).toBeVisible();
  const contact = student.getByRole("region", { name: /^Club leadership/ });
  await expect(contact).toContainText("Ms. Patel · Sponsor");
  await expect(contact).toContainText("Mr. Lee");
  await expect(contact).toContainText("Jordan K. · President");
  await expect(contact.getByRole("link", { name: "jordan.k@stu.naperville203.org" })).toBeVisible();
  await expect(student.getByRole("region", { name: "About Our Club" })).toContainText("service hours");
  await expect(student.getByRole("region", { name: "Meeting details" })).toContainText("About 1 hour a week");
  // Questions without an answer are left out.
  await expect(student.locator("article")).not.toContainText(/not provided|undefined|null/i);
  await studentContext.close();
});

test("preview matches the student page", async ({ page, browser }) => {
  // Everything but the row with Compare and Save, which is only there for students.
  const contentOf = (on: Page) => on.locator("article h1, article header ul, article section").allInnerTexts();
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto(editUrl.replace(/\/edit$/, "/preview"));
  await expect(page.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  const previewText = await contentOf(page);
  expect(previewText.length).toBeGreaterThan(5);

  const studentContext = await browser.newContext();
  const student = await studentContext.newPage();
  await signIn(student, ACCOUNTS.student);
  await student.goto("/s/nnhs/explore");
  await student.getByRole("link", { name: NAME }).click();
  await expect(student).toHaveURL(/\/activities\//);
  await expect(student.getByRole("heading", { level: 1, name: NAME })).toBeVisible();
  expect(await contentOf(student)).toEqual(previewText);
  await studentContext.close();
});

test("staff updates an already published activity later", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await goToStep(page, 2);
  await expect(page.getByText("This activity is published.")).toBeVisible();
  await page.getByLabel("Summary").fill("Updated: chess for every level, every Wednesday.");
  await waitForSave(page);

  // Clearing a required answer on a published profile is not saved.
  await page.getByLabel("Summary").fill("");
  await expect(page.getByTestId("save-status")).toContainText("required while this activity is published", { timeout: 15_000 });

  const studentContext = await browser.newContext();
  const student = await studentContext.newPage();
  await signIn(student, ACCOUNTS.student);
  await student.goto("/s/nnhs/explore");
  await expect(student.getByRole("listitem").filter({ hasText: NAME })).toContainText("Updated: chess for every level, every Wednesday.");
  await studentContext.close();
});

test("staff cannot open an activity they do not maintain", async ({ page }) => {
  await signIn(page, ACCOUNTS.teacher);
  const response = await page.goto(editUrl + "?step=1");
  expect(response?.status()).toBe(404);
});
