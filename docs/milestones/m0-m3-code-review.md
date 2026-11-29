# Code review of Milestones 0-3 (2026-11-29)

Every tracked code file was re-read (migrations, seed, SQL tests, server code, shared logic, UI,
scripts, config and tests). Findings and what changed:

## Security and data integrity
* **Role claiming trusted any verified email.** With email sign-up enabled, an email/password
  account using a school domain could claim Student or Staff. `claim_school_memberships()` now
  only acts for accounts with a Google identity (decision 006 updated). New pgTAP test.
* **Callers could set `created_by`.** A shared `private.stamp_created_by()` trigger now records the
  real signed-in user on activities, staff assignments, profiles, meetings and events.
* **A profile could be inserted already published**, skipping the required-answers check. New
  insert guard: profiles start as SETUP/STAFF_ASSIGNED/INVITED/DRAFT.
* **`updated_by` was cleared by maintenance updates.** `touch_row()` only sets it for signed-in users.
* **Function privileges.** Postgres grants EXECUTE to PUBLIC by default and per-schema revokes do
  not undo that, so grants are now revoked and re-granted explicitly. New pgTAP checks: RLS on every
  table, no function callable by anonymous visitors, only the three app RPCs callable by signed-in
  users, anon limited to public school-directory columns. Removed an unused RPC.
* **Server actions trusted browser arguments.** `changeStatusAction` now accepts only known action
  names (`isStatusAction`), notes must be strings, step values must be an object.
* Cleaned up a duplicated `prevent_key_changes` definition (the email special case is unnecessary
  because users have no write grant on `user_profiles.email`).

## Correctness
* **All-day events** stayed "upcoming" one extra day (their end is the next midnight). New
  `eventLastLocalDate` / `upcomingEvents`, used by the staff editor and the student page.
* **Admin dashboard counts and list filters disagreed** ("Not started" grouped three statuses but
  linked to one; "Approved" and "No staff assigned" had no filter). Shared filter definitions in
  `src/features/admin/activity-filters.ts` now drive both.
* **Status buttons**: admins no longer see a redundant "Submit"; staff at schools without review can
  publish a submitted profile; unpublish/inactive ask for confirmation. Rules moved to
  `src/lib/activities/lifecycle.ts` with tests.
* **Lost-connection handling**: autosave, meeting/event forms and status buttons now show a clear
  message instead of hanging, and a failed autosave keeps the "unsaved changes" warning on.

## Organization
* Editor page split: review step is `src/features/activities/review-step.tsx`.
* Removed an unnecessary `"use client"` directive from the browser Supabase client module.
* Architecture folder map, README, `.env.example` and `club-compass.cmd` updated; new
  `npm run verify` runs every check.

## Tests after the review
* pgTAP 103 (was 93), Vitest 85 (was 63), Playwright 20, typecheck, lint, secret scan and production
  build all pass on a freshly reset database.

Migrations were edited in place because nothing has been deployed to a hosted database yet. After
the first hosted deployment, schema changes must go in new migration files.
