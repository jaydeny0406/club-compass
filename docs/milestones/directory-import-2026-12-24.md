# Importing a school's club document (2026-12-24)

Requested by the product owner on 2026-12-23. The decisions and how it works are in
[decision 012](../decisions/012-directory-import.md); setup and how to try it are in the README.

## What was built

**For administrators**
* **Admin → Import clubs from a document**: choose or drag a PDF, Word, Excel or CSV file, or paste
  text. The page says what it found and what was taken out (student emails and so on) before
  anything is sent. For a spreadsheet, the administrator picks which tabs are about clubs.
* Reading shows progress and can be left and continued later.
* **Check the clubs**: grouped into "Take a look", "Can't publish yet", "Couldn't be read",
  "Already on the site", "Ready to publish", "Nothing new" and "Skipped". Each note quotes the
  document. The name, category, format and teachers can be changed right there, everything else in
  the normal editor. One button publishes everything that is ready.
* A club that is missing something required can be given to its teacher as a draft.
* A club that is already on the site shows a comparison: fill in blanks (the default), replace, or
  "it's a different club".
* **Who can edit** (on every activity's edit page, administrators only): add a teacher by school
  email, or remove one. A teacher who has never signed in gets access when they first do.
* The All activities page shows teachers who are still waiting for their first sign-in.

**For teachers**
* The clubs they are listed for appear under My Activities, with a "please check this page" note
  and an "Everything is up to date" button.
* A reminder to add an end time when the document only had a start time.
* Questionnaire step 7, "Good to know" (all optional): service hours, travel, and dues and fees.
  "What does the group do during the year?" is in step 2 and "How do members stay in touch?" in step
  5. Teachers can have an email next to their name.
* Meetings can be "Once or twice a month", for example "second Wednesday of the month".

**For students**
* "What we do" and "Good to know" on activity pages, hidden when empty.
* Service hours, travel and dues in Compare, and an "Earns service hours" filter in Explore.

**Also fixed**
* Activity cards now say "Every other Tue …" for meetings that are every other week. Before, they
  looked like weekly meetings.
* In Explore, clicking "Clear filters" or a club right after typing in the search box could be undone
  by the search, which waits a moment before it applies.
* Right after signing in, or when coming back after an hour, a page could say "Something went wrong"
  once. The database API sometimes refuses a brand-new sign-in for a moment
  ([a known Supabase problem](https://supabase.com/kb/troubleshooting/postgrest-error-pgrst303-jwt-issued-at-future-dc3630)).
  The site now asks again by itself (`src/lib/supabase/retry-new-sign-in.ts`).

## Not covered

* Reading a real document with the live AI service has **not** been tested: there is no AI account
  yet. The requests and every kind of failure (busy, no credit, declined, unusable answer) were tested
  against a stand-in server, and everything after the reading with the made-up directory.
* Scanned documents (pictures of pages) can't be read. The page says so.
* Teachers aren't emailed when they get access. Invitations by email are part of Milestone 7.

## Updating a site that already exists

There are three new migrations. They add tables and columns and loosen a few rules (a meeting without
an end time, an email next to a teacher's name). No club, answer or account is changed or removed.

```powershell
npx supabase migration up
```

## Verification

All checks were run on 2026-12-24 on the final code:

| Check | Result |
|---|---|
| `npm run check` (unit tests, typecheck, lint, secret scan) | 362 unit tests pass; typecheck, lint and secret scan clean |
| `npm run db:test` | 202 database tests pass (new file `07_directory_import.sql`: optional sections, monthly meetings, access by email and the first sign-in, who can import, publishing, replacing on purpose) |
| `npm run build` | succeeds |
| `npm run test:e2e` | 34 browser tests pass (new file `import.spec.ts`: upload, check and publish; a teacher's own clubs and missing end time; who can edit; the student pages; the same document again; a real PDF) |
| `npx supabase db diff` | no difference except the test helpers that `db:test` installs |

The checks found two mistakes that are fixed now:

* While a document is being read, one batch could hand out more clubs than it should, depending on
  how Postgres chose to run the query. The database tests failed only sometimes because of it. The
  third migration fixes it, and the test now forces that way of running the query.
* Two browser runs failed because the laptop went into standby in the middle. One of them showed that
  a test for the student pages could look at Explore before the club's page had opened. That test now
  waits for the page.

Also tried by hand with the practice directory: the Word file, uploading the same document again, adding
teachers under "Who can edit", removing an import, and the check screen at phone width.

The browser tests now remove the clubs and imports they create, so test clubs no longer pile up on a
developer's site.
