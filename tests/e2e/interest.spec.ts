import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./helpers";
import { publishTestClub, removeTestData } from "./test-data";

// Runs top to bottom with a club of its own: a student signs up, the teacher handles it, and the
// student changes their mind.
test.describe.configure({ mode: "serial" });

const STAMP = Date.now().toString(36);
const NAME = `Rocket Club ${STAMP}`;
let club = { id: "", slug: "" };

test.beforeAll(async () => {
  club = await publishTestClub(NAME, ACCOUNTS.sponsor);
});
test.afterAll(() => removeTestData(STAMP));

const listUrl = () => `/s/nnhs/staff/activities/${club.id}/interested`;
const joinBox = (page: Page) => page.getByRole("region", { name: "Can I join?" });

/** Opens the form from the button, once the page can react to clicks. */
async function openForm(page: Page, button: string) {
  await expect(page.getByRole("button", { name: button })).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: button }).click();
  return page.getByRole("dialog", { name: `I’m interested in ${NAME}` });
}

test("a student says they're interested, and corrects a mistake", async ({ page }) => {
  await signIn(page, ACCOUNTS.otherStudent);
  await page.goto(`/s/nnhs/activities/${club.slug}`);
  const form = await openForm(page, "I’m interested");
  // The email is the one of the account, and can't be changed.
  await expect(form).toContainText(ACCOUNTS.otherStudent);
  await expect(form.getByRole("textbox")).toHaveCount(2);

  await form.getByLabel("Your name").fill("Maya Chen");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText("Choose your grade.")).toBeVisible();
  await expect(form.getByText("Enter your student ID number.")).toBeVisible();
  await expect(form.getByLabel("Your name")).toHaveValue("Maya Chen");

  await form.getByRole("group", { name: "Grade" }).getByLabel("10").check();
  await form.getByLabel("Yes, I’m new").check();
  await form.getByLabel("Student ID number").fill("123456");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(joinBox(page)).toContainText("You’re interested");
  await expect(form).toHaveCount(0);

  const again = await openForm(page, "Change my details");
  await expect(again.getByLabel("Student ID number")).toHaveValue("123456");
  await again.getByRole("group", { name: "Grade" }).getByLabel("11").check();
  await again.getByRole("button", { name: "Save changes" }).click();
  await expect(again).toHaveCount(0);

  await page.goto("/s/nnhs/saved");
  await expect(page.getByRole("region", { name: /^You’re interested/ }).getByRole("link", { name: NAME })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Saved/ }).getByRole("link", { name: NAME })).toHaveCount(0);

  // The next club's form already knows the student.
  await page.goto("/s/nnhs/activities/science-bowl");
  await expect(page.getByRole("button", { name: "I’m interested" })).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "I’m interested" }).click();
  const next = page.getByRole("dialog");
  await expect(next.getByLabel("Your name")).toHaveValue("Maya Chen");
  await expect(next.getByLabel("11")).toBeChecked();
  await expect(next.getByLabel("Yes, I’m new")).not.toBeChecked();
});

test("the club's teacher copies the email and marks the student as added", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto("/s/nnhs/staff/activities");
  await page.getByRole("link", { name: `1 interested student in ${NAME} 1 to add` }).click();
  await expect(page).toHaveURL(new RegExp(`${club.id}/interested$`));
  const row = page.getByRole("row").filter({ hasText: "Maya Chen" });
  await expect(row.getByRole("cell")).toHaveText([ACCOUNTS.otherStudent, "11", "New", "123456", /^[A-Z][a-z]{2} \d+, \d{4}$/, "Not added yet"]);

  await page.getByRole("button", { name: "Copy 1 email" }).click();
  await expect(page.getByText("Copied 1 email.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(ACCOUNTS.otherStudent);

  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download spreadsheet" }).click()]);
  expect(file.suggestedFilename()).toBe(`interested-students-${club.slug}.csv`);
  expect(readFileSync(await file.path(), "utf8")).toContain(`Maya Chen,${ACCOUNTS.otherStudent},11,New,123456,`);

  await page.getByRole("button", { name: "Mark as added" }).click();
  await expect(row).toContainText("Added");
  await expect(row).not.toContainText("Not added yet");
  await expect(page.getByRole("button", { name: "Mark as added" })).toHaveCount(0);
});

test("only the club's teachers and administrators can open the list", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.teacher);
  expect((await page.goto(listUrl()))?.status()).toBe(404);
  await expect(page.getByText("Maya Chen")).toHaveCount(0);

  const as = async (account: string) => {
    const context = await browser.newContext();
    const other = await context.newPage();
    await signIn(other, account);
    return other;
  };
  const student = await as(ACCOUNTS.student);
  await student.goto(listUrl());
  await expect(student).toHaveURL(/\/denied\?area=staff/);
  // Another student's own page says nothing about it either.
  await student.goto(`/s/nnhs/activities/${club.slug}`);
  await expect(joinBox(student).getByRole("button", { name: "I’m interested" })).toBeVisible();
  await student.context().close();

  const admin = await as(ACCOUNTS.admin);
  await admin.goto("/s/nnhs/admin/activities?show=published");
  await admin.getByRole("link", { name: `1 interested in ${NAME}` }).click();
  await expect(admin.getByRole("row").filter({ hasText: "Maya Chen" })).toBeVisible();
  await admin.context().close();
});

test("teachers can look at the form, but not send it", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto(`/s/nnhs/staff/activities/${club.id}/preview`);
  const form = await openForm(page, "I’m interested");
  await expect(form).toContainText("Only students can send it.");
  await expect(form.getByRole("button", { name: "Send" })).toBeDisabled();
});

test("a student who is no longer interested leaves only a name, an email and a date", async ({ page, browser }) => {
  page.once("dialog", (dialog) => void dialog.accept());
  await signIn(page, ACCOUNTS.otherStudent);
  await page.goto(`/s/nnhs/activities/${club.slug}`);
  await expect(page.getByRole("button", { name: "Change my details" })).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "No longer interested" }).click();
  await expect(joinBox(page).getByRole("button", { name: "I’m interested" })).toBeVisible();
  await page.goto("/s/nnhs/saved");
  await expect(page.getByRole("heading", { name: "Saved Activities" })).toBeVisible();
  await expect(page.getByRole("link", { name: NAME })).toHaveCount(0);

  const context = await browser.newContext();
  const teacher = await context.newPage();
  await signIn(teacher, ACCOUNTS.sponsor);
  await teacher.goto(listUrl());
  await expect(teacher.getByRole("region", { name: /^No longer interested/ })).toContainText(`Maya Chen ${ACCOUNTS.otherStudent}`);
  await expect(teacher.getByText("No interested students right now.")).toBeVisible();
  await expect(teacher.locator("main")).not.toContainText("123456");
  await context.close();
});
