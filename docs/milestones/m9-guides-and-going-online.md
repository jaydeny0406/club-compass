# Milestone 9 - Guides, demo script and the steps for going online (2026-12-31)

Requested by the product owner on 2026-12-31. The site is ready to go online, and every step is written
down. It isn't online yet: that needs accounts at Supabase, Vercel and Google that only the owner can make.
What was decided is in [decision 021](../decisions/021-going-online-and-guides.md).

## What there is now

| File | What it is for |
| --- | --- |
| [Going online](../guides/going-online.md) | nine steps from nothing to a site with its own address, then updates, backups, error codes, problems and requests about personal data |
| [Guide for administrators](../guides/admin-setup.md), 4 pages as [PDF](../guides/pdf/Club%20Compass%20-%20guide%20for%20administrators.pdf) | the first time, every week, the next school year, who can do what |
| [Guide for teachers](../guides/teachers.md), 2 pages as [PDF](../guides/pdf/Club%20Compass%20-%20guide%20for%20teachers.pdf) | their club's page, interested students, every August |
| [Showing Club Compass](../guides/demo-script.md) | 8 minutes: what to click, what to say, likely questions, and how to put everything back |
| `supabase/demo-clubs.sql` | 14 made-up clubs for a demo on the internet |

## What the test runs turned up, and what changed

The guides were tried step by step, on a copy that is set up like a new online project. That showed some
things in the site itself:

* **In a busy minute, people would have been signed out.** Supabase limits how many can sign in within 5
  minutes, and a whole school shares that limit. Now nobody is signed out because of it.
* **When a page failed, nobody could find out why.** Now it shows a code, and the server's log has the
  reason next to it.
* **A new school has no school year yet.** "Add a club" and "Import clubs" only failed at the very end. Now
  they say right away that the school year comes first, with a link to it.
* **When the database hangs,** a page could load for minutes. Now it stops after 15 seconds and offers "Try
  again".
* **Explore without any clubs** showed an empty line "Browse by category".
* **Long email addresses** broke in the middle of a word. Now they break before the "@".
* The hosting service would have used a newer Node.js than the one everything was tested with. The version
  is fixed now.

## The last check of everything

At the end, two separate code reviews went over all the work of that day: one over the calendar, the pictures
and saving, the other over the tools for administrators, the import and the database. Each found seven
mistakes. A third one checked only these fixes, and found that two of them weren't complete. The browser tests
then showed one more, in three places. A fourth review of the newest changes found six more situations, most
of them only with quick clicks on a slow connection. Everything is fixed, and has tests.

**Saving, calendar and pictures**
* When a new event couldn't be deleted again, the window closed as if it had worked. This was so in the
  calendar and for meetings and events in the club form.
* When a window was closed while something was missing, the last change was lost without a word.
* "No, just once" and then "Yes, every week" brought back days that had been taken out. And someone who
  picked such a day as the first one didn't see the event on it.
* A save that finished late could change the address of the page someone had gone to in the meantime.
* Someone who changed an event, a meeting or a step of the club form and opened it again right away could see
  the old answers. The next change would have saved those again.
* When two people had the same step of a club's form open, the one who saved last put the old answers of the
  other one back, even with "Continue" and no change at all. Now only the answers that are new are saved.
* After "Done", the cursor could jump out of the next box while someone was typing in it.
* Loading a picture in a busy minute could sign someone out.
* An old error stayed next to "Saved." in the settings.
* When the files of an old picture couldn't be deleted, the teacher wasn't told.

**Administrators, import and database**
* When a club couldn't be deleted, its picture was gone already.
* The account of an administrator who left couldn't always be deleted.
* From a form that was still open, a club could get a category or format that had been taken away.
* After importing this year's list, students still read "last year's info".
* A teacher whose access was off was listed as "not signed in yet", with a button to invite them.
* An address with a corrected typo came back wrong from an import that wasn't finished, also from clubs that
  hadn't been read yet.
* A new school year also deleted old events of teachers and administrators, although only students' events
  were announced.

## How it was checked

* **Setting up:** all migrations on an empty database without automatic rights, the school, the first
  administrator, and a sign-in with a school account and with a private one.
* **The build** on Linux, as at the hosting service: installed from the lock file, built, started, opened.
* **Backup:** made with the command in the guide, loaded into an empty project, and compared.
* **The demo script,** from start to finish, including "Put everything back". Then once more as it would be
  online: with the made-up clubs, and with private accounts that were let in.
* **The next school year** at a made-up school with 150 clubs and 7,500 "I'm interested": 0.3 seconds.
* **Personal data:** the queries for one person, and deleting an account.
* **Secrets:** the whole Git history. It has no real keys, only the sample keys that are the same in every
  local Supabase.
* What the guide says about prices, limits and terms was read on the pages of Supabase, Vercel and Google on
  the same day. The links are at the end of the guide.

## Files, database and rules

* New: `docs/guides/`, `scripts/make-guide-pdfs.mjs`, `supabase/demo-clubs.sql`,
  `src/features/admin/year-first-notice.tsx`, `src/components/ui/email-text.tsx`. New tool for the PDF files:
  [marked](https://github.com/markedjs/marked) (only on a developer's computer).
* One migration, from the last check: `20261231233000_safer_admin_tools.sql`. Update an existing site with
  `npx supabase migration up`. It changes no answers, and nobody can see more than before.

## Acceptance, from the product spec

| Rule | State |
| --- | --- |
| Setup and recovery instructions exist | yes: going online, updates, rollback, backup and restore |
| The demo can be shown | yes, on the laptop, with the script |
| The site has an address that works | not yet: needs the owner's accounts |
| Settings for the internet are documented, and the database can be built again from the migrations | yes |
| Demo data is apart from real data | yes: separate projects, and the demo file refuses to run at a school with clubs |
| No secrets in the Git history | checked |

## Verification

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 623 of 623 pass (65 new) |
| Database tests | 523 of 523 pass (17 new) |
| Production build | pass |
| Browser tests (laptop and phone sizes) | 70 of 70 pass |

All of this was run again after the last change. The browser tests passed in one go, without a second try. The
six for administrators have three minutes each now, because 90 seconds were too short for the longest one when
several groups run at once on a laptop.

## Known limits

* The site hasn't been online yet, so the menus of the three services, a real Google sign-in and real speed on
  the internet are untested.
* Before students' data goes in, there has to be a written agreement with the school or the district. The
  questions for it are at the top of the guide for going online.

**Next.** Going online as a demo, with the owner. After that, the optional Milestone 10: "Find activities
that fit me".
