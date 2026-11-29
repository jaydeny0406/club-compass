import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

const cardTitles = (page: Page) => page.locator("main ul > li article h2");

async function openExplore(page: Page, query = "") {
  await page.goto(`/s/nnhs/explore${query}`);
  await expect(page.getByRole("heading", { name: "Explore activities" })).toBeVisible();
}

test("students search, filter by category, day and time, and sort", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await openExplore(page);

  // Category buttons filter immediately and the URL can be shared.
  await page.getByRole("group", { name: "Browse by category" }).getByLabel(/^STEM/).check();
  await expect(page).toHaveURL(/category=STEM/);
  await expect(cardTitles(page)).toHaveText(["Science Bowl", "Science Olympiad"]);

  // Search narrows further.
  await page.getByLabel("Search activities").fill("buzzer");
  await expect(cardTitles(page)).toHaveText(["Science Bowl"]);
  await page.getByLabel("Search activities").fill("");
  await expect(cardTitles(page)).toHaveText(["Science Bowl", "Science Olympiad"]);

  // Weekday and time-of-day filters combine.
  await page.getByRole("group", { name: "Meets on" }).getByLabel("Tue").check();
  await expect(cardTitles(page)).toHaveText(["Science Olympiad"]);
  await page.getByRole("group", { name: "Meets on" }).getByLabel("Tue").uncheck();
  await page.getByRole("group", { name: "Time of day" }).getByLabel(/^Before school/).check();
  await expect(page.getByText("No activities match.")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.getByRole("group", { name: "Time of day" }).getByLabel(/^Before school/)).not.toBeChecked();

  // Sorting by lowest commitment.
  await openExplore(page, "?category=STEM&sort=hours");
  await expect(cardTitles(page)).toHaveText(["Science Bowl", "Science Olympiad"]);
  await expect(page.getByLabel("Sort by")).toHaveValue("hours");
});

test("cards show enough to decide, with no blank values", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await openExplore(page, "?category=STEM");
  const card = page.locator("article").filter({ hasText: "Science Olympiad" });
  await expect(card).toContainText("STEM");
  await expect(card).toContainText("Competition team");
  await expect(card).toContainText("Beginner friendly");
  await expect(card).toContainText("About 4 hrs/week");
  await expect(card).toContainText("Tue 3:30–5:00 PM");
  await expect(card).toContainText("Closed for this season");
  await expect(page.locator("main")).not.toContainText("undefined");
  await expect(page.locator("main")).not.toContainText("null");
});

test("students save activities to a private My Plan", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.student);
  await openExplore(page, "?category=STEM");
  const save = page.getByRole("button", { name: "Save Science Olympiad to My Plan" });
  await expect(save).toHaveAttribute("data-ready", "true");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");

  await page.goto("/s/nnhs/my-plan");
  await expect(cardTitles(page)).toHaveText(["Science Olympiad"]);

  // Another student does not see it.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, "student2@stu.naperville203.org");
  await otherPage.goto("/s/nnhs/my-plan");
  await expect(otherPage.getByText("You haven't saved any activities yet.")).toBeVisible();
  await other.close();

  // Unsave from My Plan.
  const unsave = page.getByRole("button", { name: "Save Science Olympiad to My Plan" });
  await expect(unsave).toHaveAttribute("data-ready", "true");
  await unsave.click();
  await expect(page.getByText("You haven't saved any activities yet.")).toBeVisible();
});

test("students compare activities side by side", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await openExplore(page, "?category=STEM");
  await expect(page.getByRole("button", { name: "Save Science Olympiad to My Plan" })).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Compare Science Olympiad").check();
  const tray = page.getByRole("complementary", { name: "Activities to compare" });
  await expect(tray).toContainText("Pick at least 2 to compare");
  await page.getByLabel("Compare Science Bowl").check();
  await tray.getByRole("link", { name: "Compare 2 activities" }).click();

  await expect(page.getByRole("heading", { name: "Compare activities" })).toBeVisible();
  const table = page.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveText(["Science Olympiad", "Science Bowl"].map((n) => new RegExp(n)));
  const schedule = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Meeting schedule" }) });
  await expect(schedule.getByRole("cell")).toHaveCount(2);
  await expect(schedule.getByRole("cell").nth(0)).toContainText("Team practice: Tuesdays · 3:30–5:00 PM");
  await expect(schedule.getByRole("cell").nth(1)).toContainText("Practice: Thursdays · 3:30–4:30 PM");
  await expect(table.getByRole("rowheader", { name: "Can I still join in October?" })).toBeVisible();
  await expect(table).not.toContainText(/\b(best|rank|ranked|score)\b/i);

  // The comparison link can be shared/bookmarked.
  await page.reload();
  await expect(page.getByRole("table").getByRole("columnheader")).toHaveCount(2);
});

test("comparing needs at least two activities", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await page.goto("/s/nnhs/compare?ids=00000000-0000-4000-c000-000000000001");
  await expect(page.getByText("Choose 2 to 4 activities to compare.")).toBeVisible();
  // Unpublished or other-school activities never appear in a comparison.
  await page.goto("/s/nnhs/compare?ids=00000000-0000-4000-c000-000000000001,00000000-0000-4000-c000-000000000004,00000000-0000-4000-c000-000000000101");
  await expect(page.getByText("Choose 2 to 4 activities to compare.")).toBeVisible();
});
