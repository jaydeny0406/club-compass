# Club Compass

A responsive, multi-school website where students discover, compare and realistically plan school
activities, and where staff keep activity information accurate for years. The first deployment is
Naperville North High School (NNHS), but nothing in the code or schema assumes NNHS.

* Product spec: *Club Compass Codex Master Build Prompt v3*
* Architecture package: [`docs/architecture.md`](docs/architecture.md)
* Design decisions: [`docs/decisions/`](docs/decisions)
* Milestone reports: [`docs/milestones/`](docs/milestones)

## Guides

| Guide | For |
|---|---|
| [Going online](docs/guides/going-online.md) | whoever sets the site up and runs it: every step, updates, backups, problems |
| [Administrators](docs/guides/admin-setup.md) ([PDF](docs/guides/pdf/Club%20Compass%20-%20guide%20for%20administrators.pdf)) | the school's administrators |
| [Teachers](docs/guides/teachers.md) ([PDF](docs/guides/pdf/Club%20Compass%20-%20guide%20for%20teachers.pdf)) | teachers and sponsors |
| [Showing Club Compass](docs/guides/demo-script.md) | a demo of about 8 minutes, with what to click and what to say |

After a change to one of the two guides for the school, `node scripts/make-guide-pdfs.mjs` makes the PDF
files again.

## Status

Milestones 0-9 are complete, except that the site isn't online yet. That needs accounts that only its
owner can make. What is there: secure multi-school foundation with Google sign-in and roles, the staff
activity questionnaire (autosave, preview, review and publishing), structured schedules, events and
joining windows, and the student side (Explore, Saved Activities and Compare). Every account has a
private week calendar that saves by itself and marks what overlaps in red. Every club can have a
picture. Students can tell a club that they are interested, and its teachers get a list of who did.
Administrators have a to-do list, invitations that go out from their own email, tools for people,
categories and settings, and one button that starts a new school year. They can also import the club
document their school already has. Every page works on phones and with the keyboard only. See
[`docs/milestones/`](docs/milestones) for what each milestone delivered and how it was tested. Next:
going online, and after that the optional Milestone 10, "Find activities that fit me".

## Local test accounts

`npm run db:seed-users` creates these (local only; password in `scripts/local-test-accounts.mjs`):

| Account | Role | Notes |
|---|---|---|
| `student1@stu.naperville203.org`, `student2@…` | Student (NNHS) | |
| `sponsor@naperville203.org` | Staff (NNHS) | maintains Science Olympiad and Science Bowl |
| `coach@naperville203.org` | Staff (NNHS) | maintains Drama Club (draft) |
| `teacher@naperville203.org` | Staff (NNHS) | maintains nothing (for permission tests) |
| `admin@naperville203.org` | Admin (NNHS) | |
| `*@riverbend-hs.test`, `student@stu.riverbend-hs.test` | Second demo school | for cross-school isolation tests, and the calendar's browser tests |

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth with
Google, Row Level Security) · Zod · React Hook Form · Vitest + Testing Library · pgTAP ·
Playwright.

## Prerequisites

* Node.js 24. On this Windows machine a portable copy lives in `.tools/` (git-ignored); prefix any
  script with `.\club-compass.cmd`, e.g. `.\club-compass.cmd dev`. With a global Node install, use
  `npm run <script>` instead.
* Docker Desktop (for the local Supabase stack).

## First-time setup

```powershell
npm install
npm run db:start        # starts local Supabase (ports 553xx)
npm run db:reset        # applies migrations + demo seed data
npm run db:configure    # writes .env.local from the running stack
npm run db:seed-users   # creates local test accounts for every role
npm run dev             # http://localhost:3000
```

Local test accounts are listed in `scripts/seed-local-users.mjs`. Their password is local-only and is
read from `LOCAL_TEST_PASSWORD` (default documented in that script). They sign in through the
**local-only** email/password form, which only appears when
`NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true` and the app is not a production build.

## Importing a school's club document

An administrator uploads the document or spreadsheet the school already has (**Admin → Import clubs
from a document**), checks what was read, and publishes. Every teacher listed in it can then edit
their own club. How it works and what was decided:
[decision 012](docs/decisions/012-directory-import.md).

**Try it without an AI account.** Sign in as `admin@naperville203.org` and upload a file from
[`samples/`](samples): the same made-up directory as PDF, Word, Excel and CSV. On your own computer
it is read with saved answers, and nothing is sent anywhere.

**Connect the AI service** to read any other document. It uses Claude, through a
[Claude Console](https://platform.claude.com) account with credit on it. The account has to belong
to the school or to someone who is 18 or older. On your own computer:

```powershell
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

To use a key instead, add `ANTHROPIC_API_KEY=...` to `.env.local` (git-ignored) and restart
`npm run dev`. For the site on the internet, see step 9 of the
[guide for going online](docs/guides/going-online.md#step-9-let-the-site-read-your-club-document). The
import page says whether the service is connected. A directory of about 50 clubs should cost a few
dollars, and the account's owner can set a spending limit in the Console.

**Before uploading a real directory**, get the school's or district's permission: names in the
document are sent to the AI service. Student emails, personal emails and phone numbers are taken out
first. Never add a real directory to this repository.

## Google sign-in

Production sign-in uses Google school accounts. Each school lists which email domains map to which
role (`schools.student_email_domains`, `schools.staff_email_domains`). For NNHS,
`@stu.naperville203.org` → Student and `@naperville203.org` → Staff. Admins are never granted
automatically.

To enable Google locally:

1. In Google Cloud Console, create an OAuth client (type *Web application*).
2. Add the authorized redirect URI `http://127.0.0.1:55321/auth/v1/callback`.
3. Create `supabase/.env` (git-ignored):
   ```
   SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=...
   SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=...
   ```
4. Restart Supabase: `npm run db:stop` then `npm run db:start`.

For the site on the internet, see steps 2 and 4 of the
[guide for going online](docs/guides/going-online.md#step-2-signing-in-with-google).

## When something doesn't work

* **"This site can't be reached."** Start Docker Desktop, then `npm run db:start` and `npm run dev`.
* **The local test accounts can't sign in.** The database isn't running yet: `npm run db:start`.
* **"Something went wrong" and a code, or "Something went wrong while saving".** The reason is in the
  window where `npm run dev` runs, next to that code (`digest`) or after "Database error". Online, it is
  in the logs of the hosting service. What people typed isn't in there.
* **A picture can't be saved** on your own computer, and the storage service's log says `42P10`. The
  local database was set up by a newer version of that service, and lacks an index. This adds it:
  ```powershell
  docker exec supabase_db_club-compass-v3 psql -U supabase_admin -d postgres -c "create unique index if not exists bucketid_objname on storage.objects (bucket_id, name)"
  ```

## Scripts

| Script | What it does |
|---|---|
| `dev` | Start the app (Turbopack dev server) |
| `build` / `start` | Production build / serve |
| `check` | Unit tests + typecheck + lint + secret scan |
| `verify` | Everything: `check`, database tests, production build, browser tests |
| `test` | Vitest unit and component tests |
| `test:e2e` | Playwright journeys (uses installed Microsoft Edge; set `PLAYWRIGHT_CHANNEL=chromium` otherwise) |
| `db:start` / `db:stop` / `db:status` | Local Supabase stack |
| `db:reset` | Recreate local DB from `supabase/migrations` + `supabase/seed.sql` |
| `db:test` | pgTAP RLS / security tests in `supabase/tests` |
| `db:types` | Regenerate `src/types/database.ts` |
| `db:configure` | Write `.env.local` from the running stack |
| `db:seed-users` | Create local test accounts and staff assignments |

`node scripts/make-practice-directory.mjs` makes the files in `samples/` again after a change to
`src/features/import/practice-directory.ts`. `.\club-compass.cmd supabase …` runs the Supabase tool
without a global Node install, for example `.\club-compass.cmd supabase migration up` after an update.

## Environment variables

See [`.env.example`](.env.example). Only `NEXT_PUBLIC_*` values reach the browser. The Supabase
secret/service-role key is used only by local scripts (read live from `supabase status`) and must
never be added to app code; `npm run check:secrets` enforces this. The optional
`ANTHROPIC_API_KEY` is only used on the server and must never get a `NEXT_PUBLIC_` name.

## Deploying

[Putting Club Compass online](docs/guides/going-online.md) has every step, with the commands and the SQL:
a hosted Supabase project, Google sign-in, Vercel, the school, and the first administrator. It also covers
updates, backups, error codes and requests about personal data.

The database for the internet starts empty: `supabase/seed.sql` is only for your own computer. For a demo,
`supabase/demo-clubs.sql` adds 14 made-up clubs. It refuses to run at a school that has clubs already.
