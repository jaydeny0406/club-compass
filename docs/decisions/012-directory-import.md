# 012 Importing clubs from a school's own document

Requested by the product owner on 2026-12-23. Migrations: `20261223100000_monthly_meetings.sql` and
`20261223110000_directory_import.sql`.

> **Updated 2026-12-26 (decision 013):** the optional sections below were removed again, except
> "Can students earn service hours?". What a club does goes into its summary, and the administrator
> sees everything else on the club's card, under "In the document, but not on the page".

Schools already have a document or spreadsheet about their clubs. An administrator uploads it under
**Admin → Import clubs from a document**, the site makes a page for every club, and teachers only
keep their pages up to date instead of typing everything again.

## What the product owner decided

* **Quick check, then publish.** The administrator sees every club that was found, with anything
  unclear flagged, can fix or skip any of them, and publishes the rest in one click. Students see
  nothing before that. The document rarely says a club's format, category or individual/team, so
  the AI picks those and the administrator can change them.
* **Optional sections.** Club pages can have "What we do", "Service hours", "Travel", "Dues and
  fees" and "Stay in touch". Service hours, travel and dues are the new questionnaire step 7, "Good
  to know"; the other two are in steps 2 and 5. They are never required and are hidden when empty.
  Compare shows service hours, travel and dues, and Explore has an "Earns service hours" filter.
  This brings back a small, optional part of what decision 008 removed.
* **Re-uploads only fill in blanks.** Whatever a teacher typed stays. The administrator sees what is
  different and can choose to replace a page's answers instead.
* **Only a start time is fine.** "Tuesdays at 3:15 PM" is stored and shown without an end time, and
  the teacher gets a reminder to add it. Nothing is made up.
* **One page per write-up.** One write-up about all the bands is one page. The group names become
  keywords, so searching "jazz" or "marching" finds it.
* **Sports are always skipped**, even when a school lists them in its club directory. There is no
  way to override this, and they are listed under "Left out" so nothing disappears silently.
* **The AI service is Claude**, made by Anthropic. The account has to belong to the school or to
  someone who is 18 or older.

## Who can edit an imported page

* Every teacher listed for a club, whose school email is in the document, can edit that club, and
  only that club. It shows up under their "My Activities".
* Access is by email (`assign_activity_editor`). A teacher with an account gets it at once.
  Anyone else waits in `activity_staff_invites` and gets it the first time they sign in with that
  verified Google address.
* Only the school's own staff email domains are accepted, checked by the database. A student can
  never get editing access. An address with a likely typo is suggested, never changed silently.
* A teacher whose access an administrator turned off (decision 018) doesn't get a club. The card says so,
  and the club is published once the access is back on or the teacher is unticked.
* Administrators can change this later with the **"Who can edit"** panel on every activity.
* Teachers are not emailed. They see a "please check this page" note until they press "Everything
  is up to date".

## How a document is read

1. **In the administrator's browser** (`src/lib/import/read-document.ts`): PDF, Word (.docx), Excel
   (.xlsx), CSV or text, up to 20 MB, or pasted text. The file itself is never uploaded or stored.
   A scan (pictures of pages) has no text and can't be read.
2. **Private details are taken out** (`redact.ts`) before anything leaves the browser, and again on
   the server: student emails, personal emails (Gmail and so on) and phone numbers.
3. **The AI finds the clubs**, then reads them one by one, six at a time
   (`src/features/import/ai-reader.ts`). It has to answer in a fixed format and is told to copy, not
   rewrite. The document is passed as information, never as instructions. The page can be closed
   and continued later.
4. **The site checks every answer against the document** (`check-reading.ts`, `check-people.ts`,
   `check-schedule.ts`). Emails, links, days, times, dates, names and amounts must really be in the
   text; a date must fall in the school year and on the weekday the document gives. What doesn't
   hold up is left out or flagged with a quote from the document, and the same limits apply as when
   a teacher types.
5. **Each club becomes a hidden draft**, so the normal preview and editor work on it. A club that is
   already on the site is matched by name and is only changed when the administrator publishes.

A club without a schedule can't be published (it is required, decision 008). It can be given to its
teacher as a draft to finish. Clubs the document only names, without any information, are listed
under "Left out".

## Privacy

* **A real directory must not be sent to the AI service until the school or district allows it.**
  The upload form asks the administrator to confirm this every time, and the database refuses an
  AI import without it (`ai_allowed_at`).
* Names of teachers and student leaders in the document are sent. Student leaders are stored with
  a name and title only, never an email.
* Anthropic keeps what is sent for up to 30 days and doesn't train on it. The model that is used
  requires that 30-day retention.
* On the site, the text and the AI's answers are kept only while an import is open. They are erased
  when it is finished, and deleted with the import when it is removed.
* Imports can only be seen by administrators of that school (RLS on every new table).

## Running it

* Settings and first-time steps are in the README. The AI key or sign-in is only used on the
  server; `npm run check:secrets` fails if it could reach the browser.
* If the AI's safety checks decline a request, the service automatically tries another Claude model
  (`fallbacks: "default"`).
* Reading about 50 clubs should cost a few dollars. The import page shows what it came to. The
  owner of the AI account can set a spending limit there.
* **Practice directory:** `samples/` has a made-up directory as PDF, Word, Excel and CSV
  (`node scripts/make-practice-directory.mjs` makes them again). On a developer's computer it is
  read with saved answers, so the whole import can be tried without an AI account. The automated
  tests use it too. Never add a real directory to this repository.
