import { expect, type Locator, type Page } from "@playwright/test";
// @ts-expect-error - plain ESM module shared with the seed script
import { PASSWORD } from "../../scripts/local-test-accounts.mjs";

export const ACCOUNTS = {
  student: "student1@stu.naperville203.org",
  otherStudent: "student2@stu.naperville203.org",
  sponsor: "sponsor@naperville203.org",
  coach: "coach@naperville203.org",
  teacher: "teacher@naperville203.org",
  admin: "admin@naperville203.org",
  riverbendAdmin: "admin@riverbend-hs.test",
  riverbendCoach: "coach@riverbend-hs.test",
  riverbendStudent: "student@stu.riverbend-hs.test",
} as const;

/** Signs in through the local-only test-account form. */
export async function signIn(page: Page, email: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByText("Local test accounts").click();
  await page.getByLabel("Test account email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD as string);
  await page.getByRole("button", { name: "Sign in with test account" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Picks a time like "3:30 PM" from the scrollable hour and minute lists and the AM/PM dropdown. */
export async function pickTime(form: Locator, label: string, time: string) {
  const [, hour, minute, period] = /^([0-9]+):([0-9]+) (AM|PM)$/.exec(time)!;
  const group = form.getByRole("group", { name: label });
  await group.getByLabel("Hour").selectOption(hour!);
  await group.getByLabel("Minute").selectOption(minute!);
  await group.getByLabel("AM or PM").selectOption(period!);
}

export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).first().click();
  await expect(page).toHaveURL(/\/$/);
}
