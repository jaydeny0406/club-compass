import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";
import type axe from "axe-core";
import { ACCOUNTS, signIn } from "./helpers";

// Every page of every kind of person, once as on a Chromebook and once as on a phone (see
// playwright.config.ts): the automatic accessibility check, nothing wider than the screen, one main
// heading, and a name for the browser tab.
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const CLUB = "00000000-0000-4000-c000-000000000001";
const OTHER_CLUB = "00000000-0000-4000-c000-000000000002";
const EDIT = `/staff/activities/${CLUB}`;

const PAGES: Record<string, { email?: string; paths: string[] }> = {
  "a visitor": { paths: ["/", "/login", "/no-access", "/not/there"] },
  "a student": {
    email: ACCOUNTS.student,
    paths: [
      "/explore", "/explore?q=nothing+like+this", "/activities/science-olympiad", "/activities/science-bowl", "/activities/not-there", "/saved",
      `/compare?ids=${CLUB},${OTHER_CLUB}`, "/compare", "/calendar?week=2027-01-17", "/account", "/denied?area=staff", "/invite/not-there", "/not-there",
    ].map((path) => `/s/nnhs${path}`),
  },
  "a teacher": {
    email: ACCOUNTS.sponsor,
    paths: ["/staff/activities", "/staff/activities/new", ...[1, 2, 3, 4, 5, 6, 7].map((step) => `${EDIT}/edit?step=${step}`), `${EDIT}/preview`, `${EDIT}/interested`].map(
      (path) => `/s/nnhs${path}`,
    ),
  },
  "an administrator": {
    email: ACCOUNTS.admin,
    paths: ["", "/activities", "/activities?show=unchecked", "/people", "/people?show=waiting", "/people?show=students", "/categories", "/school-year", "/school-hours", "/history", "/import"].map(
      (path) => `/s/nnhs/admin${path}`,
    ),
  },
};

async function problemsOf(page: Page): Promise<string[]> {
  await page.evaluate(AXE);
  const found = await page.evaluate(async (rules) => {
    const { violations } = await (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: rules });
    return violations.map((v) => `${v.help}: ${v.nodes.map((n) => n.html.slice(0, 150)).join(" | ")}`);
  }, RULES);
  const width = page.viewportSize()!.width;
  // Compared with the real screen: window.innerWidth grows when the page is too wide.
  const tooWide = (await page.evaluate(() => document.documentElement.scrollWidth)) - width;
  if (tooWide > 1) found.push(`${tooWide} pixels wider than the screen`);
  if ((await page.title()).trim() === "") found.push("no title");
  return found;
}

for (const [who, { email, paths }] of Object.entries(PAGES)) {
  test(`every page works for ${who}`, async ({ page }) => {
    if (email) await signIn(page, email);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }), `one main heading on ${path}`).toHaveCount(1);
      expect.soft(await problemsOf(page), path).toEqual([]);
    }
  });
}

test("a page that isn't there keeps the menu", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  const response = await page.goto("/s/nnhs/not-there");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "We couldn't find that page" })).toBeVisible();
  await expect(page).toHaveTitle(/^Page not found/);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "My Calendar" })).toBeVisible();
});
