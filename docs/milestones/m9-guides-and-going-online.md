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
* No migration. No change to who may see or change what.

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
| Unit tests | 562 of 562 pass (4 new) |
| Database tests | 506 of 506 pass |
| Production build | pass |
| Browser tests (laptop and phone sizes) | 70 of 70 pass |

The six browser tests for administrators had to run a second time. In the first run, with four groups at
once on this laptop, the longest one ran out of its 90 seconds. They have three minutes now.

## Known limits

* The site hasn't been online yet, so the menus of the three services, a real Google sign-in and real speed on
  the internet are untested.
* The school has to agree before students' data goes in. The questions for it are at the top of the guide for
  going online.

**Next.** Going online as a demo, with the owner. After that, the optional Milestone 10: "Find activities
that fit me".
