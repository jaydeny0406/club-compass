import { expect, test, type Browser, type Page } from "@playwright/test";
import { schoolYearName } from "../../src/lib/admin/school-year";
import { signIn } from "./helpers";
import { openTestSchool, publishTestClub, signedIn } from "./test-data";

// Runs top to bottom in a school of its own, because these tools change things for a whole school.
// Every test follows several people, one after the other, and that takes a while.
test.describe.configure({ mode: "serial", timeout: 180_000 });

let school: Awaited<ReturnType<typeof openTestSchool>>;
let admin = "";
let teacher = "";
let student = "";
let robots = { id: "", slug: "" };

test.beforeAll(async () => {
  school = await openTestSchool(`e2e-${Date.now().toString(36)}`);
  admin = await school.addAccount("Ada Admin", "ADMIN");
  teacher = await school.addAccount("Theo Teacher", "STAFF");
  student = await school.addAccount("Stella Student", "STUDENT");
  robots = await publishTestClub("Robot Club", teacher, { slug: school.slug, adminEmail: admin });
});
test.afterAll(() => school?.remove());

const at = (path: string) => `/s/${school.slug}${path}`;
const row = (page: Page, text: string) => page.getByRole("row").filter({ hasText: text });
const todo = (page: Page, text: string) => page.getByRole("region", { name: "Needs your attention" }).getByRole("listitem").filter({ hasText: text });

/** Someone else, at a computer of their own. */
async function person(browser: Browser, email?: string, path?: string) {
  const page = await (await browser.newContext()).newPage();
  if (email) await signIn(page, email, path && at(path));
  return page;
}

test("an administrator adds a club and invites its teacher, whose link opens it", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page, admin, at("/admin"));
  await expect(page.getByRole("link", { name: "1 published" })).toBeVisible();
  await page.getByRole("link", { name: /^All clubs/ }).click();
  await page.getByRole("link", { name: "Add a club" }).click();
  await page.getByLabel("Official activity name").fill("Chess Club");
  await page.getByLabel("Activity format").selectOption({ label: "Club" });
  await page.getByLabel("Main category").selectOption({ label: "Recreation" });
  await page.getByRole("button", { name: "Create draft and continue" }).click();
  await expect(page.getByText("Draft created.")).toBeVisible({ timeout: 45_000 });

  await page.goto(at("/admin"));
  await expect(page.getByText("2 clubs: 1 published, 1 not published")).toBeVisible();
  await todo(page, "club without a teacher").getByRole("link", { name: /^Assign/ }).click();
  await row(page, "Chess Club").getByRole("link", { name: "Add a teacher to Chess Club" }).click();
  const newTeacher = `nina.new@${school.domain}`;
  const panel = page.locator("details", { hasText: "Who can edit" });
  await panel.getByLabel("Add a teacher by school email").fill(newTeacher);
  await panel.getByRole("button", { name: "Add teacher" }).click();
  await expect(panel).toContainText("Hasn’t signed in yet");

  await page.goto(at("/admin"));
  await todo(page, "teacher not signed in yet").getByRole("link", { name: /^Invite/ }).click();
  await expect(row(page, newTeacher)).toContainText("Not invited yet");
  await row(page, newTeacher).getByRole("button", { name: `Invite ${newTeacher}` }).click();
  const invitation = page.getByRole("dialog", { name: "Invitation" });
  await expect(invitation).toContainText("You can edit the page of Chess Club.");
  const gmail = new URL((await invitation.getByRole("link", { name: /^Open in Gmail/ }).getAttribute("href"))!);
  expect(gmail.hostname).toBe("mail.google.com");
  expect(gmail.searchParams.get("to")).toBe(newTeacher);
  await invitation.getByRole("button", { name: "Copy message" }).click();
  await expect(invitation.getByText("Copied the message.")).toBeVisible();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message.replaceAll("\r\n", "\n")).toBe(gmail.searchParams.get("body"));
  const link = new URL(/http\S+\/invite\/\S+/.exec(message)![0]);
  await invitation.getByRole("button", { name: "Close" }).click();
  await expect(row(page, newTeacher)).toContainText(/Invited [A-Z][a-z]{2} \d+, \d{4}/);

  // Their very first visit.
  await school.addAccount("Nina New", "STAFF");
  const nina = await person(browser);
  await nina.goto(link.href);
  await expect(nina).toHaveURL((url) => url.pathname === "/login" && url.searchParams.get("next") === link.pathname);
  await expect(nina.getByText("You’re invited to edit your club’s page")).toBeVisible();
  await signIn(nina, newTeacher, link.pathname);
  await expect(nina).toHaveURL(/\/staff\/activities\/[0-9a-f-]{36}\/edit\?step=1&welcome=1$/);
  await expect(nina.getByText("Welcome! You can edit the page of Chess Club now.")).toBeVisible();
  await expect(nina.getByRole("heading", { level: 1, name: "Chess Club" })).toBeVisible();

  // The link is no use to anybody else.
  const other = await person(browser, teacher);
  await other.goto(link.href);
  await expect(other.getByRole("heading", { name: "This invitation is for another account" })).toBeVisible();
  await expect(other.getByText("Chess Club")).toHaveCount(0);

  await page.goto(at("/admin/people"));
  await expect(row(page, newTeacher)).toContainText("Chess Club");
});

test("an administrator decides who is an administrator, and who has access", async ({ page, browser }) => {
  page.on("dialog", (dialog) => void dialog.accept());
  await signIn(page, admin, at("/admin/people"));
  // Nobody can take away their own access.
  await expect(row(page, admin)).toContainText("(you)");
  await expect(row(page, admin).getByRole("button")).toHaveCount(0);

  await row(page, teacher).getByRole("button", { name: /^Make admin/ }).click();
  await expect(page.getByText("They are an administrator now.")).toBeVisible();
  const theo = await person(browser, teacher, "/admin");
  await expect(theo.getByRole("heading", { name: "Admin", exact: true })).toBeVisible();
  await row(page, teacher).getByRole("button", { name: /^Make staff/ }).click();
  await expect(page.getByText("They aren’t an administrator anymore.")).toBeVisible();
  await theo.goto(at("/admin"));
  await expect(theo).toHaveURL(/\/denied\?area=admin/);

  await page.getByRole("link", { name: "Students (1)" }).click();
  const search = page.getByRole("searchbox", { name: "Search by name or email" });
  await search.fill("nobody, (really) 100%");
  await search.press("Enter");
  await expect(page.getByText("Nobody found for “nobody, (really) 100%”.")).toBeVisible();
  await search.fill("stella");
  await search.press("Enter");
  await row(page, student).getByRole("button", { name: /^Turn access off/ }).click();
  await expect(page.getByText("Their access is turned off.")).toBeVisible();
  const stella = await person(browser, student);
  await expect(stella).toHaveURL(/\/no-access$/);
  await row(page, student).getByRole("button", { name: /^Turn access on/ }).click();
  await expect(page.getByText("Their access is back on.")).toBeVisible();
  await stella.goto(at("/explore"));
  await expect(stella.getByRole("link", { name: "Robot Club" })).toBeVisible();
});

test("categories can be added, moved, taken away and brought back", async ({ page }) => {
  await signIn(page, admin, at("/admin/categories"));
  const categories = page.getByRole("region", { name: "Categories" });
  const items = categories.getByRole("listitem");
  const count = await items.count();
  await categories.getByRole("button", { name: "Add a category" }).click();
  const form = page.getByRole("dialog", { name: "Add a category" });
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByText("Enter a name.")).toBeVisible();
  await form.getByLabel("Name").fill("Robots & Machines");
  await form.getByText("Purple").click();
  await expect(form.getByRole("button", { name: "Save" })).toBeEnabled();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toHaveCount(0);
  await expect(items).toHaveCount(count + 1);
  await expect(items.last()).toContainText("Robots & Machines");
  await page.getByRole("button", { name: "Move Robots & Machines up" }).click();
  await expect(items.nth(count - 1)).toContainText("Robots & Machines");
  // The button that was pressed moved with its row, and still has the focus.
  await expect(page.getByRole("button", { name: "Move Robots & Machines up" })).toBeFocused();

  // The robot club was in STEM.
  await page.getByRole("button", { name: "Change STEM" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Take away" }).click();
  const takeAway = page.getByRole("dialog", { name: "Take away “STEM”?" });
  await takeAway.getByLabel("Where does its club go?").selectOption({ label: "Robots & Machines" });
  await takeAway.getByRole("button", { name: "Take away" }).click();
  await expect(takeAway).toHaveCount(0);
  await expect(items.filter({ hasText: "Robots & Machines" })).toContainText("1 club");
  await expect(page.getByRole("button", { name: "Change STEM" })).toHaveCount(0);
  await page.getByRole("button", { name: "Bring back STEM" }).click();
  await expect(items.filter({ hasText: "STEM" })).toContainText("No clubs");
});

test("only a club that students have never seen can be deleted", async ({ page }) => {
  page.on("dialog", (dialog) => void dialog.accept());
  await signIn(page, admin, at(`/staff/activities/${robots.id}/edit?step=7`));
  await expect(page.getByText("Step 7 of 7")).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete club" })).toHaveCount(0);

  await page.goto(at("/admin/activities"));
  const search = page.getByRole("searchbox", { name: "Search by club or teacher" });
  await search.fill("nina chess");
  await search.press("Enter");
  await expect(page.getByRole("link", { name: "All (1)" })).toBeVisible();
  await row(page, "Chess Club").getByRole("link", { name: "Edit Chess Club" }).click();
  await page.getByRole("link", { name: /Review/ }).click();
  await expect(page.getByText("Students have never seen this club, so you can still delete it.")).toBeVisible();
  await page.getByRole("button", { name: "Delete club" }).click();
  await expect(page).toHaveURL(/\/admin\/activities\?deleted=1$/);
  await expect(page.getByText("The club is deleted.")).toBeVisible();
  await expect(row(page, "Robot Club")).toBeVisible();
  await expect(row(page, "Chess Club")).toHaveCount(0);

  await page.getByRole("link", { name: "History" }).click();
  const entries = page.getByRole("listitem");
  await expect(entries.filter({ hasText: "deleted" })).toContainText("Ada Admin deleted Chess Club.");
  await expect(entries.filter({ hasText: `nina.new@${school.domain}` })).toContainText(`Ada Admin added nina.new@${school.domain} as a teacher of Chess Club.`);
  await expect(entries.filter({ hasText: "made" })).toContainText("Ada Admin made Theo Teacher an administrator.");
});

test("the school's settings count right away", async ({ page, browser }) => {
  const theo = await person(browser, teacher, "/staff/activities");
  await expect(theo.getByRole("link", { name: "Add an activity" })).toBeVisible();
  await signIn(page, admin, at("/admin/school-year"));
  const settings = page.getByRole("region", { name: "Settings" });
  await settings.getByRole("group", { name: "Can teachers add clubs themselves?" }).getByText("No").click();
  await settings.getByRole("button", { name: "Save" }).click();
  await expect(settings.getByText("Saved.")).toBeVisible();
  await theo.reload();
  await expect(theo.getByRole("heading", { name: "Robot Club" })).toBeVisible();
  await expect(theo.getByRole("link", { name: "Add an activity" })).toHaveCount(0);
});

test("a new school year keeps the clubs, marked as last year's until a teacher checks them", async ({ page, browser }) => {
  const stella = await signedIn(student);
  await stella.rpc("send_interest", { p_activity_id: robots.id, p_name: "Stella Student", p_grade: 10, p_is_new: true, p_student_number: "123456" }).throwOnError();
  const day = (daysFromNow: number) => new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [first, last] = [day(-30), day(240)];
  const year = schoolYearName(first, last);

  await signIn(page, admin, at("/admin"));
  await todo(page, "The school year 2025-2026 is over").getByRole("link", { name: /^Start the next one/ }).click();
  await page.getByRole("button", { name: "Start the next school year" }).click();
  const form = page.getByRole("dialog", { name: "Start the next school year" });
  await expect(form.getByLabel("First day of school")).toHaveValue("2026-08-12");
  await form.getByLabel("First day of school").fill(first);
  await form.getByLabel("Last day of school").fill(last);
  await expect(form).toContainText("student IDs from “I’m interested” are deleted for good");
  await expect(form.getByRole("button", { name: `Start ${year}` })).toBeDisabled();
  await form.getByLabel("Yes, start the new school year").check();
  await form.getByRole("button", { name: `Start ${year}` }).click();
  await expect(page.getByText(`The school year ${year} has started. 1 club page came along.`)).toBeVisible();
  await expect(page.getByRole("heading", { name: `School year ${year}` })).toBeVisible();
  expect((await stella.from("activity_interests").select("id").throwOnError()).data).toEqual([]);

  const reader = await person(browser, student, "/explore");
  await expect(reader.getByRole("listitem").filter({ hasText: "Robot Club" })).toContainText("Last year’s information");
  await reader.getByRole("link", { name: "Robot Club" }).click();
  await expect(reader.getByText(`Not checked yet for ${year}`)).toBeVisible();
  await expect(reader.getByRole("button", { name: "I’m interested" })).toBeVisible();

  await page.goto(at("/admin"));
  await todo(page, "club not checked this year").getByRole("link", { name: /^Remind/ }).click();
  await row(page, "Robot Club").getByRole("button", { name: "Remind Robot Club" }).click();
  const reminder = page.getByRole("dialog", { name: "Remind the teacher of Robot Club" });
  await expect(reminder).toContainText(teacher);
  await expect(reminder).toContainText(at(`/staff/activities/${robots.id}/edit`));

  const theo = await person(browser, teacher, "/staff/activities");
  await theo.getByRole("link", { name: "Still last school year’s information. Please check it." }).click();
  await theo.getByRole("button", { name: "Everything is up to date" }).click();
  await expect(theo.getByText("Thanks! Marked as up to date.")).toBeVisible();
  await reader.reload();
  await expect(reader.getByRole("heading", { level: 1, name: "Robot Club" })).toBeVisible();
  await expect(reader.getByText(`Not checked yet for ${year}`)).toHaveCount(0);
  await page.goto(at("/admin"));
  await expect(todo(page, "not checked this year")).toHaveCount(0);
});
