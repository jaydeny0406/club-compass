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
  await expect(page.getByTestId("join-answer")).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("staff can use the questionnaire on a phone", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  for (const step of [1, 2, 3, 4, 5, 6, 7, 8]) {
    await page.goto(`/s/nnhs/staff/activities/00000000-0000-4000-c000-000000000001/edit?step=${step}`);
    await expect(page.getByText(`Step ${step} of 8`)).toBeVisible();
    await expectNoHorizontalScroll(page);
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
  await expect(page.getByRole("table")).toBeVisible();
  // The table scrolls sideways inside its own box; the page itself does not.
  await expectNoHorizontalScroll(page);
});
