import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, pickTime, signIn } from "./helpers";
import { borrowRiverbend } from "./test-data";

// Runs top to bottom in the demo school. Its student has saved Riverbend Robotics, which meets on
// Monday, Wednesday and Friday from 3:15 to 5:45 PM.
test.describe.configure({ mode: "serial" });

const STAMP = Date.now().toString(36);
const WORK = `Work ${STAMP}`;
const ROBOTICS = "Riverbend Robotics";
const CALENDAR = "/s/riverbend/calendar";
let giveBack = async () => {};

test.beforeAll(async () => {
  giveBack = await borrowRiverbend(STAMP);
});
test.afterAll(() => giveBack());

const day = (page: Page, date: string) => page.getByRole("region", { name: new RegExp(`^${date}`) });
const eventOn = (page: Page, date: string, title: string) => day(page, date).getByRole("button", { name: new RegExp(`^${title}`) });
const warning = (page: Page) => page.getByRole("region", { name: /overlap.* this week$/ });

/** The week of January 17, once it reacts to clicks. */
async function openCalendar(page: Page) {
  await page.goto(`${CALENDAR}?week=2027-01-17`);
  await expect(page.getByRole("button", { name: "Add event" })).toHaveAttribute("data-ready", "true");
}

async function addEvent(page: Page, title: string, kind: string, date: string, from: string, to: string, alsoOn: string[] = []) {
  await page.getByRole("button", { name: "Add event" }).click();
  const form = page.getByRole("dialog", { name: "Add event" });
  await form.getByLabel("Title").fill(title);
  await form.getByText(kind, { exact: true }).click();
  await form.getByLabel("Day", { exact: true }).fill(date);
  await pickTime(form, "Starts at", from);
  await pickTime(form, "Ends at", to);
  if (alsoOn.length > 0) await form.getByText("Yes, every week").click();
  for (const weekday of alsoOn) await form.getByText(weekday, { exact: true }).click();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toHaveCount(0);
}

test("a student adds work, and sees exactly when it overlaps with a saved club", async ({ page }) => {
  await signIn(page, ACCOUNTS.riverbendStudent);
  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "My Calendar" })).toBeVisible();
  await openCalendar(page);
  await expect(eventOn(page, "Monday, Jan 18", ROBOTICS)).toBeVisible();

  await addEvent(page, WORK, "Work", "2027-01-18", "5:00 PM", "7:00 PM", ["Wed", "Fri"]);
  for (const date of ["Monday, Jan 18", "Wednesday, Jan 20", "Friday, Jan 22"]) {
    await expect(warning(page)).toContainText(`${date}, 5:00–5:45 PM: ${ROBOTICS} and ${WORK} are at the same time.`);
    await expect(eventOn(page, date, WORK)).toHaveAccessibleName(`${WORK}, 5:00–7:00 PM, Overlaps with ${ROBOTICS}, 5:00–5:45 PM`);
  }
  await expect(eventOn(page, "Tuesday, Jan 19", WORK)).toHaveCount(0);

  // Dinner starts when work ends, so they only touch. The dentist is during school.
  await addEvent(page, `Dinner ${STAMP}`, "Family", "2027-01-18", "7:00 PM", "7:30 PM");
  await addEvent(page, `Dentist ${STAMP}`, "Other", "2027-01-19", "1:00 PM", "2:00 PM");
  await expect(warning(page)).toContainText(`Tuesday, Jan 19, 1:00–2:00 PM: Dentist ${STAMP} and School are at the same time.`);
  await expect(warning(page)).not.toContainText("Dinner");

  // Nothing is blocked: everything is still there after a reload.
  await page.reload();
  await expect(eventOn(page, "Monday, Jan 18", ROBOTICS)).toBeVisible();
  await expect(eventOn(page, "Monday, Jan 18", WORK)).toBeVisible();
  await expect(eventOn(page, "Monday, Jan 18", "Dinner")).toBeVisible();
  await expect(eventOn(page, "Tuesday, Jan 19", "Dentist")).toBeVisible();
});

test("an event that repeats can change on one day, or on all of them", async ({ page }) => {
  await signIn(page, ACCOUNTS.riverbendStudent);
  await openCalendar(page);
  await eventOn(page, "Wednesday, Jan 20", WORK).dblclick(); // stays open after a double click too
  await page.getByRole("dialog", { name: WORK }).getByRole("button", { name: "Change" }).click();
  await page.getByRole("button", { name: "Only Wednesday, Jan 20" }).click();
  const form = page.getByRole("dialog", { name: "Change only Wednesday, Jan 20" });
  await pickTime(form, "Starts at", "6:00 PM"); // the end moves along
  await form.getByRole("button", { name: "Save" }).click();
  await expect(eventOn(page, "Wednesday, Jan 20", WORK)).toHaveAccessibleName(`${WORK}, 6:00–8:00 PM`);
  await expect(warning(page)).not.toContainText("Wednesday");
  await expect(warning(page)).toContainText("Monday, Jan 18, 5:00–5:45 PM");

  await eventOn(page, "Friday, Jan 22", WORK).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Only Friday, Jan 22" }).click();
  await expect(eventOn(page, "Friday, Jan 22", WORK)).toHaveCount(0);
  await expect(page).toHaveURL(/\?week=2027-01-17$/);

  await page.getByRole("button", { name: "Week after" }).click();
  for (const date of ["Monday, Jan 25", "Wednesday, Jan 27", "Friday, Jan 29"]) await expect(eventOn(page, date, WORK)).toHaveAccessibleName(/, 5:00–7:00 PM/);
  await eventOn(page, "Monday, Jan 25", WORK).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: /^All days/ }).click();
  await expect(eventOn(page, "Monday, Jan 25", WORK)).toHaveCount(0);

  // The changed Wednesday is an event of its own by now.
  await page.getByRole("button", { name: "Week before" }).click();
  await expect(eventOn(page, "Wednesday, Jan 20", WORK)).toBeVisible();
  await expect(eventOn(page, "Monday, Jan 18", WORK)).toHaveCount(0);
});

test("a new event in another week takes the calendar there", async ({ page }) => {
  await signIn(page, ACCOUNTS.riverbendStudent);
  await openCalendar(page);
  await addEvent(page, `Concert ${STAMP}`, "Recreation", "2027-02-10", "7:00 PM", "9:00 PM");
  await expect(page.getByText("Feb 7–13, 2027")).toBeVisible();
  await expect(eventOn(page, "Wednesday, Feb 10", "Concert")).toBeVisible();
  await expect(page).toHaveURL(/\?week=2027-02-07$/);
  await page.reload();
  await expect(eventOn(page, "Wednesday, Feb 10", "Concert")).toBeVisible();
});

test("what a student switches off stays off", async ({ page }) => {
  await signIn(page, ACCOUNTS.riverbendStudent);
  await openCalendar(page);
  const change = async (name: string) => {
    const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes(CALENDAR));
    await page.getByRole("checkbox", { name }).click();
    expect((await saved).ok()).toBe(true);
  };
  await change(ROBOTICS);
  await change("School");
  await page.reload();
  await expect(page.getByRole("checkbox", { name: ROBOTICS })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "School" })).not.toBeChecked();
  await expect(eventOn(page, "Friday, Jan 22", ROBOTICS)).toHaveCount(0);
  await expect(day(page, "Friday, Jan 22")).not.toContainText("8:20 AM");
  await expect(warning(page)).toHaveCount(0);

  await expect(page.getByRole("button", { name: "Add event" })).toHaveAttribute("data-ready", "true");
  await change(ROBOTICS);
  await change("School");
  await expect(eventOn(page, "Friday, Jan 22", ROBOTICS)).toBeVisible();
  await expect(day(page, "Friday, Jan 22")).toContainText("8:20 AM–3:05 PM");
});

test("an administrator sets the school's hours and days off for every calendar", async ({ page, browser }) => {
  await signIn(page, ACCOUNTS.riverbendAdmin);
  await page.getByRole("link", { name: "Change school hours" }).click();
  await expect(page).toHaveURL(/\/admin\/school-hours$/);
  const row = (name: string) => page.getByRole("listitem").filter({ hasText: name });
  await page.getByRole("button", { name: "Change Wednesday" }).click();
  const hours = page.getByRole("dialog", { name: "School hours" });
  await pickTime(hours, "School starts at", "9:20 AM");
  await hours.getByRole("button", { name: "Save" }).click();
  await expect(row("Wednesday")).toContainText("9:20 AM–3:05 PM");
  await expect(row("Thursday")).toContainText("8:20 AM–3:05 PM");

  const snow = `Snow day ${STAMP}`;
  await page.getByRole("button", { name: "Add a day off" }).click();
  const dayOff = page.getByRole("dialog", { name: "Add a day off" });
  await dayOff.getByLabel("Name").fill(snow);
  await dayOff.getByLabel("First day").fill("2027-01-20");
  await dayOff.getByLabel("Last day (optional)").fill("2027-01-21");
  await dayOff.getByRole("button", { name: "Save" }).click();
  await expect(row(snow)).toContainText("Jan 20–21, 2027");

  const context = await browser.newContext();
  const student = await context.newPage();
  await signIn(student, ACCOUNTS.riverbendStudent);
  await openCalendar(student);
  const wednesday = day(student, "Wednesday, Jan 20");
  await expect(wednesday).toContainText(`No school: ${snow}`);
  await expect(wednesday).not.toContainText("AM–3:05 PM");
  // The club takes the day off too, but the student's own event stays.
  await expect(eventOn(student, "Wednesday, Jan 20", ROBOTICS)).toHaveCount(0);
  await expect(eventOn(student, "Wednesday, Jan 20", WORK)).toBeVisible();
  await student.getByRole("button", { name: "Week after" }).click();
  await expect(day(student, "Wednesday, Jan 27")).toContainText("9:20 AM–3:05 PM");
  await expect(day(student, "Thursday, Jan 28")).toContainText("8:20 AM–3:05 PM");

  page.once("dialog", (question) => void question.accept());
  await page.getByRole("button", { name: `Change ${snow}` }).click();
  await page.getByRole("dialog", { name: "Change day off" }).getByRole("button", { name: "Delete" }).click();
  await expect(row(snow)).toHaveCount(0);
  await openCalendar(student);
  await expect(eventOn(student, "Wednesday, Jan 20", ROBOTICS)).toBeVisible();
  await context.close();
});

test("teachers and administrators can't open a calendar", async ({ page }) => {
  await signIn(page, ACCOUNTS.riverbendAdmin);
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Calendar" })).toHaveCount(0);
  await page.goto(CALENDAR);
  await expect(page).toHaveURL(/\/denied\?area=calendar$/);
  await expect(page.getByText("the students’ calendar")).toBeVisible();
});
