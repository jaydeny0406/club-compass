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

test("staff can use the questionnaire on a phone", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  for (const step of [1, 2, 3, 4, 5, 6, 7]) {
    await page.goto(`/s/nnhs/staff/activities/00000000-0000-4000-c000-000000000001/edit?step=${step}`);
    await expect(page.getByText(`Step ${step} of 7`)).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
});

test("administrators can use their tools on a phone", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  for (const tool of ["", "/activities", "/people", "/people?show=waiting", "/people?show=students", "/categories", "/school-year", "/school-hours", "/history", "/import"]) {
    await page.goto(`/s/nnhs/admin${tool}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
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
