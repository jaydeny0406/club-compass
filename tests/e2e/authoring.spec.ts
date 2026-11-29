import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./helpers";

// One staff -> admin -> student loop. Tests run in order and share the database state.
test.describe.configure({ mode: "serial" });

const NAME = `Chess Club ${Date.now().toString(36)}`;
let editUrl = "";

async function waitForSave(page: Page) {
  await expect(page.getByTestId("save-status")).toContainText("Saved", { timeout: 15_000 });
}

async function goToStep(page: Page, step: number) {
  await page.goto(`${editUrl}?step=${step}`);
  await expect(page.getByText(`Step ${step} of 9`)).toBeVisible();
  // Wait for the form to hydrate before typing.
  if (![6, 9].includes(step)) await expect(page.locator("form[data-ready=true]").last()).toBeAttached();
}

test("staff sees only the activities they maintain", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto("/s/nnhs/staff/activities");
  await expect(page.getByRole("heading", { name: "Science Olympiad" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Science Bowl" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Key Club" })).toHaveCount(0);
});

test("staff creates a draft and it autosaves", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto("/s/nnhs/staff/activities/new");
  await page.getByLabel("Official activity name").fill(NAME);
  await page.getByLabel("Type of activity").selectOption({ label: "Club" });
  await page.getByLabel("Main category").selectOption({ label: "Recreation" });
  await page.getByRole("button", { name: "Create draft and continue" }).click();
  await expect(page.getByText("Draft created.")).toBeVisible();
  editUrl = page.url().split("?")[0]!;

  await goToStep(page, 2);
  await page.getByLabel("One-sentence summary").fill("Play chess, learn openings, and compete in friendly tournaments.");
  await waitForSave(page);
  await page.getByLabel("Full description").fill("A relaxed club for players of every level.");
  await page.getByLabel("What do students actually do?").fill("Play games, solve puzzles, and enter local tournaments.");
  await page.getByLabel("Competitive", { exact: true }).check();
  await waitForSave(page);

  // Draft persists across a reload.
  await page.reload();
  await expect(page.locator("form[data-ready=true]")).toBeAttached();
  await expect(page.getByLabel("One-sentence summary")).toHaveValue("Play chess, learn openings, and compete in friendly tournaments.");
  await expect(page.getByLabel("Competitive", { exact: true })).toBeChecked();
});

test("questionnaire validates answers and blocks submit until required answers exist", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await goToStep(page, 4);
  await page.getByLabel("Hours per week: lightest weeks").fill("5");
  await page.getByLabel("Hours per week: typical week").fill("3");
  await expect(page.getByText("Lightest weeks can't be more than a typical week.")).toBeVisible();
  await expect(page.getByTestId("save-status")).toContainText("Not saved yet");

  await goToStep(page, 9);
  await expect(page.getByText(/required answers are missing/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit for review" })).toBeDisabled();
});

test("staff completes the profile and submits it", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);

  await goToStep(page, 3);
  await page.getByLabel("Open to anyone").check();
  await page.getByLabel("Beginner friendly").check();
  await page.getByRole("group", { name: /join after the school year begins/ }).getByLabel("Yes").check();
  await page.getByLabel("Step-by-step: how does a student join?").fill("Come to any Wednesday meeting in the library.");
  await waitForSave(page);

  await goToStep(page, 4);
  await page.getByLabel("Hours per week: lightest weeks").fill("1");
  await page.getByLabel("Hours per week: typical week").fill("2");
  await page.getByLabel("Fall").check();
  await page.getByLabel("Winter").check();
  await waitForSave(page);

  await goToStep(page, 5);
  await page.getByRole("group", { name: "Days" }).getByLabel("Wed").check();
  await page.getByLabel("Start time").fill("15:30");
  await page.getByLabel("End time").fill("16:30");
  await page.getByLabel("Location").fill("Library");
  await page.getByRole("button", { name: "Add meeting time" }).click();
  await expect(page.getByText("Meeting time added.")).toBeVisible();

  await goToStep(page, 7);
  await page.getByLabel("Teacher, coach or sponsor name(s)").fill("Ms. Patel");
  await page.getByLabel("Official school email for questions").fill("sponsor@naperville203.org");
  await waitForSave(page);

  await goToStep(page, 8);
  await page.getByLabel("No fees").check();
  await waitForSave(page);

  await goToStep(page, 9);
  await expect(page.getByText("All required answers are complete.")).toBeVisible();
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByText("Submitted for review.")).toBeVisible();
  await expect(page.getByText("Waiting for review").first()).toBeVisible();
});

test("admin reviews and publishes; student sees it", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/s/nnhs/admin/activities?status=SUBMITTED");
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
  await expect(student.getByText("Not provided").first()).toBeVisible();
  await expect(student.getByText("undefined")).toHaveCount(0);
  await expect(student.getByText("null")).toHaveCount(0);
  await studentContext.close();
});

test("preview matches the student page", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto(editUrl.replace(/\/edit$/, "/preview"));
  const previewText = await page.locator("article").innerText();

  const studentContext = await browser.newContext();
  const student = await studentContext.newPage();
  await signIn(student, ACCOUNTS.student);
  await student.goto("/s/nnhs/explore");
  await student.getByRole("link", { name: NAME }).click();
  await expect(student).toHaveURL(/\/activities\//);
  const studentText = await student.locator("article").innerText();
  expect(previewText).toBe(studentText);
  await studentContext.close();
});

test("staff updates an already published activity later", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await goToStep(page, 2);
  await expect(page.getByText("This activity is published.")).toBeVisible();
  await page.getByLabel("One-sentence summary").fill("Updated: chess for every level, every Wednesday.");
  await waitForSave(page);

  // Clearing a required field on a published profile is not saved.
  await page.getByLabel("Full description").fill("");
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
