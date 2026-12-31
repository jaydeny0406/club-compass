import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./helpers";
import { takeOffSavedList } from "./test-data";

test.describe.configure({ mode: "serial" });

/** Titles of the seeded demo clubs only, so activities added locally don't affect these tests. */
const cardTitles = (page: Page) => page.locator("main ul > li article :is(h2, h3)").filter({ hasText: /^Science (Bowl|Olympiad)$/ });

/** The club that the tests save. The student may have other clubs on the list already. */
const olympiad = (page: Page) => cardTitles(page).filter({ hasText: "Science Olympiad" });

let putBack = async () => {};
test.beforeAll(async () => {
  putBack = await takeOffSavedList(ACCOUNTS.student, "science-olympiad");
});
test.afterAll(() => putBack());

async function openExplore(page: Page, query = "") {
  await page.goto(`/s/nnhs/explore${query}`);
  await expect(page.getByRole("heading", { name: "Explore activities" })).toBeVisible();
}

/** Filter groups are collapsed until opened. */
async function openFilter(page: Page, title: string) {
  const section = page.locator(`details[data-filter-section="${title}"]`);
  if (!(await section.evaluate((el) => (el as HTMLDetailsElement).open))) await section.locator("summary").click();
  return page.getByRole("group", { name: title });
}

test("filters are listed in the agreed order and open one group at a time", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await openExplore(page);
  const titles = await page.locator("details[data-filter-section]").evaluateAll((els) => els.map((el) => el.getAttribute("data-filter-section")));
  expect(titles).toEqual([
    "Activity format", "Meets on", "Time of day", "Season", "Individual or team",
    "Weekly time commitment", "Can I join?", "How to join", "Other",
  ]);
  // Closed by default, so the panel is short.
  await expect(page.getByRole("group", { name: "Meets on" })).toBeHidden();
  await page.locator("summary", { hasText: "Meets on" }).click();
  await expect(page.getByRole("group", { name: "Meets on" })).toBeVisible();
  await page.locator("summary", { hasText: "Meets on" }).click();
  await expect(page.getByRole("group", { name: "Meets on" })).toBeHidden();

  // A group with an active filter starts open and shows how many are on.
  await openExplore(page, "?day=2");
  await expect(page.getByRole("group", { name: "Meets on" })).toBeVisible();
  await expect(page.locator("summary", { hasText: "Meets on" })).toContainText("1 selected");
});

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
  await (await openFilter(page, "Meets on")).getByLabel("Tue").check();
  await expect(cardTitles(page)).toHaveText(["Science Olympiad"]);
  // The group the student opened stays open while results update.
  await page.getByRole("group", { name: "Meets on" }).getByLabel("Tue").uncheck();
  await expect(cardTitles(page)).toHaveText(["Science Bowl", "Science Olympiad"]);
  await (await openFilter(page, "Time of day")).getByLabel(/^Before school/).check();
  await expect(cardTitles(page)).toHaveCount(0);
  await page.getByLabel("Search activities").fill("words that no club has");
  await expect(page).toHaveURL(/q=words/);
  await expect(page.getByText("No activities match.")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.locator('input[name="time"][value="BEFORE"]')).not.toBeChecked();
  await expect(page.getByLabel("Search activities")).toHaveValue("");

  // Clearing also wins over a search that was typed a moment before.
  await page.getByRole("group", { name: "Browse by category" }).getByLabel(/^STEM/).check();
  await expect(page.getByRole("link", { name: "Clear search and filters" })).toBeVisible();
  await page.getByLabel("Search activities").fill("buzzer");
  await page.getByRole("link", { name: "Clear search and filters" }).click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.getByLabel("Search activities")).toHaveValue("");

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
  await expect(card).toContainText("Competition Team");
  // The card's header is in the category color, with the name in large type.
  const header = card.locator("header");
  await expect(header).toContainText("STEM");
  await expect(header.getByRole("heading", { name: "Science Olympiad" })).toBeVisible();
  expect(await header.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  // Worked out from its meetings: one practice a week, and build sessions in winter.
  await expect(card).toContainText("1.5–3.5 hrs/week");
  await expect(card).toContainText("Tue 3:30–5:00 PM");
  await expect(card).toContainText("Closed for this season");
  await expect(page.locator("main")).not.toContainText("undefined");
  await expect(page.locator("main")).not.toContainText("null");
});

test("students save activities to a private Saved Activities list", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.student);
  await openExplore(page, "?category=STEM");
  const save = page.getByRole("button", { name: "Save Science Olympiad to Saved Activities" });
  await expect(save).toHaveAttribute("data-ready", "true");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(save).toBeEnabled();

  await page.getByRole("link", { name: "Saved Activities" }).click();
  await expect(page).toHaveURL(/\/saved$/);
  await expect(page.getByRole("heading", { name: "Saved Activities" })).toBeVisible();
  await expect(olympiad(page)).toBeVisible();
  await expect(page.getByRole("region", { name: /^Saved \(\d+\)$/ })).toContainText("Only you can see this list.");
  // Old "My Plan" links still work.
  await page.goto("/s/nnhs/my-plan");
  await expect(page).toHaveURL(/\/saved$/);

  // Another student does not see it.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, ACCOUNTS.otherStudent);
  await otherPage.goto("/s/nnhs/saved");
  await expect(otherPage.getByRole("heading", { name: "Saved Activities" })).toBeVisible();
  await expect(olympiad(otherPage)).toHaveCount(0);
  await other.close();

  // Unsave from Saved Activities.
  const unsave = page.getByRole("button", { name: "Save Science Olympiad to Saved Activities" });
  await expect(unsave).toHaveAttribute("data-ready", "true");
  await unsave.click();
  await expect(olympiad(page)).toHaveCount(0);
});

test("students compare activities side by side", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await openExplore(page, "?category=STEM");
  await expect(page.getByRole("button", { name: "Save Science Olympiad to Saved Activities" })).toHaveAttribute("data-ready", "true");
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
  await page.goto("/s/nnhs/compare?ids=00000000-0000-4000-c000-000000000001,00000000-0000-4000-c000-000000000005,00000000-0000-4000-c000-000000000101");
  await expect(page.getByText("Choose 2 to 4 activities to compare.")).toBeVisible();
});
