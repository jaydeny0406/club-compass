import { expect, test } from "@playwright/test";
import { ACCOUNTS, signIn, signOut } from "./helpers";

test("signed-out visitors are sent to sign in, then back", async ({ page }) => {
  await page.goto("/s/nnhs/staff");
  await expect(page).toHaveURL(/\/login\?next=%2Fs%2Fnnhs%2Fstaff/);
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("student signs in, lands on Explore, and is denied staff and admin areas", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await expect(page).toHaveURL(/\/s\/nnhs\/explore$/);
  await expect(page.getByRole("heading", { name: "Explore activities" })).toBeVisible();
  await expect(page.getByRole("link", { name: "My Activities" })).toHaveCount(0);

  await page.goto("/s/nnhs/staff");
  await expect(page).toHaveURL(/\/s\/nnhs\/denied\?area=staff/);
  await page.goto("/s/nnhs/admin");
  await expect(page).toHaveURL(/\/s\/nnhs\/denied\?area=admin/);
  await signOut(page);
});

test("staff signs in to My Activities and cannot open admin", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await expect(page).toHaveURL(/\/s\/nnhs\/staff/);
  await expect(page.getByRole("heading", { name: "My Activities" })).toBeVisible();
  await page.goto("/s/nnhs/admin");
  await expect(page).toHaveURL(/\/s\/nnhs\/denied\?area=admin/);
});

test("admin signs in to the admin portal", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await expect(page).toHaveURL(/\/s\/nnhs\/admin/);
  await expect(page.getByRole("heading", { name: "Admin", exact: true })).toBeVisible();
});

test("an admin from another school cannot enter NNHS", async ({ page }) => {
  await signIn(page, ACCOUNTS.riverbendAdmin);
  await expect(page).toHaveURL(/\/s\/riverbend\/admin/);
  await page.goto("/s/nnhs/explore");
  await expect(page).toHaveURL(/\/no-access\?school=nnhs/);
});

test("the browser never receives a secret or service-role key", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/login");
  const html = await page.content();
  const scripts = await page.locator("script[src]").evaluateAll((els) => els.map((el) => (el as HTMLScriptElement).src));
  expect(scripts.length).toBeGreaterThan(0);
  const bodies = [html];
  for (const src of scripts) bodies.push(await (await page.request.get(src)).text());
  const all = bodies.join(" ");
  expect(all).not.toMatch(/sb_secret_/);
  expect(all).not.toMatch(/service_role/);
});
