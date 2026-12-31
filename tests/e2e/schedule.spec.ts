import { expect, test } from "@playwright/test";
import { ACCOUNTS, pickTime, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

const SCIOLY_EDIT = "/s/nnhs/staff/activities/00000000-0000-4000-c000-000000000001/edit";
const TAG = Date.now().toString(36);
const MEETING = `Saturday build ${TAG}`;
const EVENT = `Fall invitational ${TAG}`;

test("staff manages multiple weekly schedule rows, saved automatically", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto(`${SCIOLY_EDIT}?step=3`);
  const meetings = page.getByRole("list", { name: "Meeting times" });
  await expect(meetings.getByText("Team practice", { exact: true }).first()).toBeVisible();
  await expect(meetings.getByText("Build sessions", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "+ Add a meeting time" }).click();
  const form = page.getByRole("form", { name: "Add a meeting time" });
  const status = form.getByTestId("row-save-status");
  await form.getByLabel("Name (optional)").fill(MEETING);
  await expect(status).toContainText("Not saved yet");

  // Pressing Done on an incomplete row shows what is missing.
  await form.getByRole("button", { name: "Done" }).click();
  await expect(form.getByText("Choose at least one day.", { exact: true })).toBeVisible();
  await expect(form.getByText("Choose a start time.", { exact: true })).toBeVisible();
  await expect(form.getByLabel("Name (optional)")).toHaveValue(MEETING);

  await form.getByRole("group", { name: "Days" }).getByLabel("Sat").check();
  await pickTime(form, "Start time", "12:00 PM");
  await pickTime(form, "End time", "9:00 AM");
  await expect(status).toContainText("End time must be after the start time.");

  await pickTime(form, "Start time", "9:00 AM");
  await pickTime(form, "End time", "12:00 PM");
  await form.getByLabel("Season (optional)").selectOption("SPRING");
  await expect(status).toHaveText("Saved");
  await form.getByRole("button", { name: "Done" }).click();
  await expect(meetings.getByText(MEETING, { exact: true }).first()).toBeVisible();
  await expect(meetings.getByText("Saturdays · 9:00 AM–12:00 PM")).toBeVisible();
  // Someone with a keyboard goes on where they were, although the form is gone.
  await expect(page.getByRole("button", { name: "+ Add a meeting time" })).toBeFocused();

  // Edits save themselves too.
  const row = meetings.getByRole("listitem").filter({ hasText: MEETING });
  await row.getByRole("button", { name: /Edit/ }).press("Enter");
  const edit = page.getByRole("form", { name: "Edit meeting time" });
  await expect(edit.getByRole("heading", { name: "Edit meeting time" })).toBeFocused();
  await pickTime(edit, "End time", "1:05 PM");
  await expect(edit.getByTestId("row-save-status")).toHaveText("Saved");
  await edit.getByRole("button", { name: "Done" }).press("Enter");
  await expect(meetings.getByText("Saturdays · 9:00 AM–1:05 PM")).toBeVisible();
  await expect(row.getByRole("button", { name: /Edit/ })).toBeFocused();

  // Opened again right after Done, the form starts with the new answers.
  await row.getByRole("button", { name: /Edit/ }).click();
  await pickTime(edit, "End time", "1:10 PM");
  await edit.getByRole("button", { name: "Done" }).click();
  await row.getByRole("button", { name: /Edit/ }).click();
  await expect(edit.getByRole("group", { name: "End time" }).getByLabel("Minute")).toHaveValue("10");
  await edit.getByRole("button", { name: "Done" }).click();
  await expect(meetings.getByText("Saturdays · 9:00 AM–1:10 PM")).toBeVisible();
});

test("staff adds, edits and removes events, saved automatically", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto(`${SCIOLY_EDIT}?step=4`);
  await page.getByRole("button", { name: "+ Add an event" }).click();
  const form = page.getByRole("form", { name: "Add an event" });
  await form.getByLabel("Event title").fill(EVENT);
  await form.getByLabel("Type").selectOption("COMPETITION");
  await form.getByLabel(/^Date/).fill("2027-01-16");
  await pickTime(form, "Start time", "8:00 AM");
  await pickTime(form, "End time (optional)", "4:00 PM");
  await form.getByLabel("Location").fill("Neuqua Valley HS");
  await expect(form.getByTestId("row-save-status")).toHaveText("Saved");
  await form.getByRole("button", { name: "Done" }).click();
  const upcoming = page.getByRole("list", { name: "Upcoming events" });
  await expect(upcoming.getByText(EVENT, { exact: true }).first()).toBeVisible();
  await expect(upcoming.getByText("Sat, Jan 16, 2027 · 8:00 AM–4:00 PM")).toBeVisible();

  const row = upcoming.getByRole("listitem").filter({ hasText: EVENT });
  await row.getByRole("button", { name: /Edit/ }).click();
  const edit = page.getByRole("form", { name: "Edit event" });
  const start = edit.getByRole("group", { name: "Start time" });
  await expect(start.getByLabel("Hour")).toHaveValue("8");
  await expect(start.getByLabel("AM or PM")).toHaveValue("AM");
  await edit.getByRole("group", { name: "Status" }).getByLabel("Tentative").check();
  await expect(edit.getByTestId("row-save-status")).toHaveText("Saved");
  await edit.getByRole("button", { name: "Done" }).click();
  await expect(row).toContainText("Tentative");

  // Opened again right after Done, the form starts with the new answers.
  await row.getByRole("button", { name: /Edit/ }).click();
  await edit.getByLabel("Location").fill("Metea Valley HS");
  await edit.getByRole("button", { name: "Done" }).click();
  await row.getByRole("button", { name: /Edit/ }).click();
  await expect(edit.getByLabel("Location")).toHaveValue("Metea Valley HS");
  await edit.getByRole("button", { name: "Done" }).click();
  await expect(row).toContainText("Metea Valley HS · Required · Tentative");
});

test("students see the schedule, events, and when they can join", async ({ page }) => {
  await signIn(page, ACCOUNTS.student);
  await page.goto("/s/nnhs/activities/science-olympiad");
  const schedule = page.getByRole("region", { name: "Meeting details" });
  await expect(schedule.getByText("Tuesdays, 3:30–5:00 PM")).toBeVisible();
  await expect(schedule.getByText(MEETING)).toBeVisible();
  await expect(schedule.getByText("Times are approximate")).toBeVisible();
  await expect(schedule).toContainText(/Time commitment [0-9.–]+ hours a week/);

  const events = page.getByRole("region", { name: "Upcoming events" });
  await expect(events.getByText(EVENT)).toBeVisible();
  await expect(events.getByRole("listitem").filter({ hasText: EVENT })).toContainText("Tentative");

  const join = page.getByRole("region", { name: "Can I join?" });
  await expect(join).toContainText("Closed for this season");
  await expect(join).toContainText("Sep 18, 2026");
  await expect(join.locator("dl > div").filter({ hasText: "Join in October?" })).toContainText("No");
  await expect(join.getByRole("button", { name: "I’m interested" })).toHaveCount(0);

  await page.goto("/s/nnhs/activities/science-bowl");
  await expect(join).toContainText("Join any time");
  await expect(join.getByRole("button", { name: "I’m interested" })).toBeVisible();
});

test("staff removes the test event and meeting", async ({ page }) => {
  page.on("dialog", (dialog) => void dialog.accept());
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto(`${SCIOLY_EDIT}?step=4`);
  await page.getByRole("list", { name: "Upcoming events" }).getByRole("listitem").filter({ hasText: EVENT }).getByRole("button", { name: /Remove/ }).click();
  await expect(page.getByText("Event removed.")).toBeVisible();

  await page.goto(`${SCIOLY_EDIT}?step=3`);
  await page.getByRole("list", { name: "Meeting times" }).getByRole("listitem").filter({ hasText: MEETING }).getByRole("button", { name: /Remove/ }).click();
  await expect(page.getByText("Meeting time removed.")).toBeVisible();
});
