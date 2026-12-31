import { expect, test, type Page } from "@playwright/test";
import { ACCOUNTS, signIn } from "./helpers";
import { pictureFiles, publishTestClub, removeTestData } from "./test-data";

// Runs top to bottom with a club of its own: its teacher adds a picture, students see it, and an
// administrator takes it away again.
test.describe.configure({ mode: "serial" });

const STAMP = Date.now().toString(36);
const NAME = `Photo Club ${STAMP}`;
let club = { id: "", slug: "" };
/** Where the picture is, once it is there. */
let address = "";

test.beforeAll(async () => {
  club = await publishTestClub(NAME, ACCOUNTS.sponsor);
});
test.afterAll(() => removeTestData(STAMP));

const formUrl = () => `/s/nnhs/staff/activities/${club.id}/edit?step=2`;
const picture = (page: Page) => page.getByRole("img", { name: `Picture of ${NAME}` });

/** A tall drawing with three stripes, red, green and blue, that says where it was "taken". */
async function drawPhoto(page: Page) {
  const drawing = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1200, height: 1500 });
    const pen = canvas.getContext("2d")!;
    ["#dc2626", "#16a34a", "#2563eb"].forEach((color, i) => {
      pen.fillStyle = color;
      pen.fillRect(0, i * 500, 1200, 500);
    });
    return canvas.toDataURL("image/jpeg", 0.9).split(",")[1]!;
  });
  const file = Buffer.from(drawing, "base64");
  const place = Buffer.from("Exif\0\0taken at 12.34 North, 56.78 West");
  const extra = Buffer.concat([Buffer.from([0xff, 0xe1, 0, place.length + 2]), place]);
  return { name: "team.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([file.subarray(0, 2), extra, file.subarray(2)]) };
}

/** The color in the middle of a picture on the page, as "red", "green" or "blue". */
const middle = (page: Page) =>
  picture(page).evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 });
    const pen = canvas.getContext("2d")!;
    pen.drawImage(img, img.naturalWidth / 2, img.naturalHeight / 2, 1, 1, 0, 0, 1, 1);
    const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
    return red! > 150 ? "red" : green! > blue! ? "green" : "blue";
  });

test("a teacher adds a picture, and chooses which part shows", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto("/s/nnhs/staff/activities");
  await page.getByRole("link", { name: `Add a picture of ${NAME}` }).click();
  await expect(page).toHaveURL(/edit\?step=2#picture$/);
  await expect(page.getByRole("button", { name: "Add a picture" })).toHaveAttribute("data-ready", "true");

  const chooser = page.getByTestId("picture-file");
  await chooser.setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await expect(page.getByText("This file can’t be opened here.")).toBeVisible();

  const photo = await drawPhoto(page);
  expect(photo.buffer.includes("taken at")).toBe(true);
  await chooser.setInputFiles(photo);
  const window = page.getByRole("dialog", { name: "Add a picture" });
  await window.getByRole("button", { name: "Use this picture" }).click();
  await expect(window.getByText("Tick this first.")).toBeVisible();
  await window.getByLabel("Everyone in this picture is allowed to be shown").check();
  await window.getByLabel("Move the picture up or down").fill("0");
  await window.getByRole("button", { name: "Use this picture" }).click();
  await expect(page.getByText("Your picture is saved.")).toBeVisible();
  await expect(window).toHaveCount(0);
  await expect(page).toHaveURL(/edit\?step=2/);

  address = (await picture(page).getAttribute("src"))!.replace("-small.jpg", "-large.jpg");
  expect(await middle(page)).toBe("red");
  const file = await page.request.get(address);
  expect(file.headers()["content-type"]).toBe("image/jpeg");
  expect(file.headers()["cache-control"]).toContain("private");
  expect((await file.body()).includes("taken at")).toBe(false);
  expect(await pictureFiles(club.id)).toHaveLength(2);
  // The button on My Activities is only there until there is a picture.
  await page.goto("/s/nnhs/staff/activities");
  await expect(page.getByRole("link", { name: `Edit ${NAME}` })).toBeVisible();
  await expect(page.getByRole("link", { name: `Add a picture of ${NAME}` })).toHaveCount(0);
});

test("students see it on the card and on the club's page, and nobody else can open it", async ({ page, browser, playwright }) => {
  await signIn(page, ACCOUNTS.student);
  await page.goto(`/s/nnhs/explore?q=${STAMP}`);
  const card = page.getByRole("article", { name: NAME });
  await expect(card.locator("img")).toHaveAttribute("src", address.replace("-large.jpg", "-small.jpg"));
  // A club without a picture is only its color.
  await page.goto("/s/nnhs/explore?q=Science+Bowl");
  await expect(page.getByRole("article", { name: "Science Bowl" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Science Bowl" }).locator("img")).toHaveCount(0);

  await page.goto(`/s/nnhs/activities/${club.slug}`);
  const about = page.getByRole("region", { name: "About Our Club" });
  await expect(about.getByRole("img", { name: `Picture of ${NAME}` })).toBeVisible();
  expect(await middle(page)).toBe("red");
  const [image, text] = await Promise.all([picture(page).boundingBox(), about.getByText("A club that only exists during a test.").boundingBox()]);
  expect(image!.y + image!.height).toBeLessThan(text!.y);

  const signedOut = await playwright.request.newContext({ baseURL: new URL(page.url()).origin });
  expect((await signedOut.get(address)).status()).toBe(404);
  await signedOut.dispose();
  const elsewhere = await browser.newContext();
  const stranger = await elsewhere.newPage();
  await signIn(stranger, ACCOUNTS.riverbendStudent);
  expect((await stranger.request.get(address)).status()).toBe(404);
  await elsewhere.close();
});

test("a new picture takes the place of the old one", async ({ page }) => {
  await signIn(page, ACCOUNTS.sponsor);
  await page.goto(formUrl());
  await expect(page.getByRole("button", { name: "Change picture" })).toHaveAttribute("data-ready", "true");
  await page.getByTestId("picture-file").setInputFiles(await drawPhoto(page));
  const window = page.getByRole("dialog", { name: "Change the picture" });
  await window.getByLabel("Everyone in this picture is allowed to be shown").check();
  await window.getByRole("button", { name: "Use this picture" }).click();
  await expect(page.getByText("Your picture is saved.")).toBeVisible();
  await expect(picture(page)).not.toHaveAttribute("src", address.replace("-large.jpg", "-small.jpg"));
  expect(await middle(page)).toBe("green");
  // The old one is gone for good.
  expect((await page.request.get(address)).status()).toBe(404);
  expect(await pictureFiles(club.id)).toHaveLength(2);
  address = (await picture(page).getAttribute("src"))!;
});

test("an administrator can take a picture away", async ({ page }) => {
  page.once("dialog", (dialog) => void dialog.accept());
  await signIn(page, ACCOUNTS.admin);
  await page.goto(formUrl());
  await expect(page.getByRole("button", { name: "Change picture" })).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "Remove picture" }).click();
  await expect(page.getByText("The picture is gone.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add a picture" })).toBeVisible();
  await expect(picture(page)).toHaveCount(0);
  expect((await page.request.get(address)).status()).toBe(404);
  expect(await pictureFiles(club.id)).toEqual([]);
  await page.goto(`/s/nnhs/activities/${club.slug}`);
  await expect(page.getByRole("region", { name: "About Our Club" })).toBeVisible();
  await expect(picture(page)).toHaveCount(0);
});
