import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./helpers";

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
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
  for (const step of [1, 2, 3, 4, 5, 6, 7]) {
    await page.goto(`/s/nnhs/staff/activities/00000000-0000-4000-c000-000000000001/edit?step=${step}`);
    await expect(page.getByText(`Step ${step} of 7`)).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
});
