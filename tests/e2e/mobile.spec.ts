import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./helpers";

async function expectNoHorizontalScroll(page: Page) {
  // Compare with the real screen width: window.innerWidth grows when the page is too wide.
  const overflow = (await page.evaluate(() => document.documentElement.scrollWidth)) - page.viewportSize()!.width;
  expect(overflow).toBeLessThanOrEqual(1);
}

test("students can browse and read an activity on a phone", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await page.goto("/s/nnhs/explore");
  await expectNoHorizontalScroll(page);
  await page.getByRole("link", { name: "Science Olympiad" }).click();
  await expect(page.getByRole("region", { name: "Can I join?" })).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("the interest form fits on a phone", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await page.goto("/s/nnhs/activities/science-bowl");
  const button = page.getByRole("button", { name: "I’m interested" });
  await expect(button).toHaveAttribute("data-ready", "true");
  await button.click();
  const form = page.getByRole("dialog");
  await form.getByRole("button", { name: "Send" }).scrollIntoViewIfNeeded();
  await expect(form.getByRole("button", { name: "Send" })).toBeInViewport();
  await expectNoHorizontalScroll(page);
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toHaveCount(0);
});

test("the calendar is a list on a phone, and its form fits", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await page.goto("/s/nnhs/calendar?week=2027-01-17");
  const add = page.getByRole("button", { name: "Add event" });
  await expect(add).toHaveAttribute("data-ready", "true");
  // The whole menu fits, and the days are below each other.
  await expect(page.getByRole("link", { name: "Account" })).toBeInViewport({ ratio: 1 });
  const top = async (name: string) => (await page.getByRole("region", { name }).boundingBox())!.y;
  expect(await top("Tuesday, Jan 19")).toBeGreaterThan(await top("Monday, Jan 18"));
  await expect(page.getByRole("region", { name: "Tuesday, Jan 19" })).toContainText("7:45 AM–3:10 PM");
  await expectNoHorizontalScroll(page);

  await add.click();
  const form = page.getByRole("dialog", { name: "Add event" });
  await form.getByText("Yes, every week").click();
  await expect(form.getByRole("checkbox", { name: "Wednesday" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Done" })).toBeInViewport({ ratio: 1 });
  await expectNoHorizontalScroll(page);
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(form).toHaveCount(0);
});

test("staff can go through the questionnaire on a phone", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto("/s/nnhs/staff/activities/00000000-0000-4000-c000-000000000001/edit");
  const steps = page.getByRole("navigation", { name: "Questionnaire steps" });
  await expect(steps.getByRole("link").first()).toBeInViewport({ ratio: 1 });
  // The questions of a step are on the screen right away, below everything that stands above them.
  for (const [step, title] of [[4, "Events"], [7, "Review and publish"], [2, "What it is"]] as const) {
    await steps.getByRole("link", { name: title }).click();
    await expect(page.getByText(`Step ${step} of 7`)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("heading", { level: 2, name: title })).toBeInViewport({ ratio: 1 });
  }

  // Something that can't be saved stays in view, and "Continue" goes to the answer that needs a change.
  const summary = page.getByLabel(/^Summary/);
  await expect(page.locator("form[data-ready=true]")).toBeVisible();
  await summary.fill("word ".repeat(201));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(summary).toBeFocused();
  await expect(summary).toBeInViewport();
  await expect(page.getByTestId("save-status")).toContainText("Not saved yet");
  await page.getByRole("button", { name: "Continue" }).scrollIntoViewIfNeeded();
  await expect(page.getByTestId("save-status")).toBeInViewport({ ratio: 1 });
});

test("the whole menu fits on a phone, also an administrator's", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  const menu = page.getByRole("navigation", { name: "Main" });
  for (const name of ["Explore", "Saved Activities", "Calendar", "My Activities", "Admin", "Account"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
});

test("students can filter and compare on a phone", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await page.goto("/s/nnhs/explore");
  // Filters are tucked behind a button on small screens.
  await expect(page.getByRole("group", { name: "Meets on" })).toBeHidden();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.locator("summary", { hasText: "Meets on" }).click();
  await expect(page.getByRole("group", { name: "Meets on" })).toBeVisible();
  await expectNoHorizontalScroll(page);

  await page.goto("/s/nnhs/compare?ids=00000000-0000-4000-c000-000000000001,00000000-0000-4000-c000-000000000002");
  // Both clubs are next to each other, and their names stay on top.
  for (const name of [/Science Olympiad/, /Science Bowl/]) await expect(page.getByRole("columnheader", { name })).toBeInViewport({ ratio: 1 });
  await page.getByRole("rowheader", { name: "Contact" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("columnheader", { name: /Science Bowl/ })).toBeInViewport({ ratio: 1 });
  await expectNoHorizontalScroll(page);
});
