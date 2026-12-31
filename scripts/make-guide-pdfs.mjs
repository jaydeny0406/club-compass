// Prints the guides for administrators and teachers as PDF files, to hand out or to email:
//   node scripts/make-guide-pdfs.mjs
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { marked } from "marked";

const GUIDES = [
  { from: "docs/guides/admin-setup.md", to: "docs/guides/pdf/Club Compass - guide for administrators.pdf" },
  { from: "docs/guides/teachers.md", to: "docs/guides/pdf/Club Compass - guide for teachers.pdf" },
];

const STYLE = `
  body { margin: 0; color: #14213d; font: 10pt/1.45 "Segoe UI", system-ui, sans-serif; }
  h1 { margin: 0 0 7pt; font-size: 19pt; line-height: 1.2; color: #1f4e79; }
  h2 { margin: 15pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5pt solid #1f4e79; font-size: 13.5pt; line-height: 1.25; color: #1f4e79; }
  h1, h2 { break-after: avoid; }
  p, ul, ol, table { margin: 0 0 7pt; }
  ul, ol { padding-left: 16pt; }
  li { margin-bottom: 4pt; }
  li p, li ul { margin-bottom: 3pt; }
  img { display: block; max-width: 100%; max-height: 68mm; margin: 4pt auto; border: 0.75pt solid #d5dbe5; border-radius: 5pt; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; break-inside: avoid; }
  th, td { padding: 4pt 7pt; border: 0.75pt solid #d5dbe5; text-align: left; vertical-align: top; }
  th { background: #eaf1f8; }
  /* The tables without column names. */
  thead:not(:has(th:not(:empty))) { display: none; }
  thead:not(:has(th:not(:empty))) + tbody td:first-child { width: 38%; font-weight: 600; }
  tr { break-inside: avoid; }
`;

/** Pictures go into the page itself, because it isn't a file that could look for others next to it. */
const withPictures = (html, folder) =>
  html.replace(/src="([^"]+\.png)"/g, (_, file) => `src="data:image/png;base64,${readFileSync(resolve(folder, file)).toString("base64")}"`);

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? "msedge" });
const page = await browser.newPage();
for (const { from, to } of GUIDES) {
  const text = readFileSync(from, "utf8");
  const title = /^# (.+)$/m.exec(text)[1];
  await page.setContent(`<!doctype html><html lang="en"><title>${title}</title><style>${STYLE}</style>${withPictures(await marked.parse(text), dirname(from))}</html>`);
  await page.pdf({
    path: to,
    format: "Letter",
    margin: { top: "13mm", bottom: "16mm", left: "17mm", right: "17mm" },
    printBackground: true,
    tagged: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%; padding:0 17mm; font:8pt 'Segoe UI',sans-serif; color:#5b6779; display:flex; justify-content:space-between"><span>${title}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
  });
  console.log(to);
}
await browser.close();
