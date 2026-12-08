# Club Compass

A responsive, multi-school website where students discover, compare and realistically plan school
activities, and where staff keep activity information accurate for years. The first deployment is
Naperville North High School (NNHS), but nothing in the code or schema assumes NNHS.

* Product spec: *Club Compass Codex Master Build Prompt v3*
* Architecture package: [`docs/architecture.md`](docs/architecture.md)
* Design decisions: [`docs/decisions/`](docs/decisions)
* Milestone reports: [`docs/milestones/`](docs/milestones)

## Status

Milestones 0-3 are complete: secure multi-school foundation with Google sign-in and roles, the staff
activity questionnaire (autosave, preview, review and publishing), and structured schedules, events
and joining windows. See [`docs/milestones/`](docs/milestones) for what each milestone delivered and
how it was tested. Next: Milestone 4, the student Explore directory.

## Local test accounts

`npm run db:seed-users` creates these (local only; password in `scripts/local-test-accounts.mjs`):

| Account | Role | Notes |
|---|---|---|
| `student1@stu.naperville203.org` | Student (NNHS) | |
| `sponsor@naperville203.org` | Staff (NNHS) | maintains Science Olympiad and Science Bowl |
| `coach@naperville203.org` | Staff (NNHS) | maintains Drama Club (draft) |
| `teacher@naperville203.org` | Staff (NNHS) | maintains nothing (for permission tests) |
| `admin@naperville203.org` | Admin (NNHS) | |
| `*@riverbend-hs.test` | Second demo school | for cross-school isolation tests |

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

For a hosted Supabase project, enable the Google provider in the dashboard, add
`https://<project>.supabase.co/auth/v1/callback` as the redirect URI in Google, and add
`https://<your-site>/auth/callback` to Supabase's allowed redirect URLs.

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

## Environment variables

See [`.env.example`](.env.example). Only `NEXT_PUBLIC_*` values reach the browser. The Supabase
secret/service-role key is used only by local scripts (read live from `supabase status`) and must
never be added to app code; `npm run check:secrets` enforces this.

## Deploying (outline, finalized in Milestone 9)

1. Create a hosted Supabase project; run `npx supabase link` and `npx supabase db push`.
2. Enable the Google provider; disable email sign-ups.
3. Deploy to Vercel with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and
   `NEXT_PUBLIC_SITE_URL`. Do **not** set `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN`.
4. Insert the school row (name, slug, timezone, email domains) and grant the first admin
   membership with SQL.
