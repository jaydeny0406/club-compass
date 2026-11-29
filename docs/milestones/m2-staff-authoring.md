# Milestone 2 - Staff activity creation and maintenance

**Implemented.**
* `activity_profiles` (one per activity per academic year) holding every questionnaire answer
  from spec steps 2, 3, 4, 7 and 8 as structured columns; `activity_categories` (one primary).
* Questionnaire defined once as data (`src/lib/activities/questionnaire.ts`): 9 steps, labels,
  help text, "required to publish" flags, conditional fields (fee details, "other" join method).
  Zod schemas are generated from it (`src/lib/validation/activity.ts`).
* Staff portal: My Activities, Add an activity (atomic `create_activity_draft` RPC), multi-step
  editor with progress indicator and completion %, autosave after 1.2 s plus "Save draft",
  validation messages tied to fields, review step listing missing answers with links,
  Submit / Publish / Mark as up to date, student preview using the exact student component.
* Admin: dashboard counts by status, all-activities table with status filters, review actions
  (publish, approve, return for revision with required note, unpublish, mark inactive, reactivate).
* Students: published activities list (basic, Milestone 4 adds search/filters) and the full activity
  page. Missing values show "Not provided".

**Migrations.** `20261128200000_activity_profiles.sql`.

**Security.**
* Students see an activity, its categories and profile only when the current-year profile is
  PUBLISHED and not retired; staff see unpublished profiles only for activities they maintain.
* Status guard trigger enforces the lifecycle matrix (decision 004): staff can draft and submit,
  publish only when the school has `require_review = false` or after approval; review notes,
  approval, return, unpublish and inactive are admin-only; edits keep a published profile live.
* Publish requirements enforced in SQL (`private.profile_missing_fields`), mirrored in TypeScript
  and checked by a unit test.
* Only admins retire activities. Category changes go through an RPC that re-checks edit rights;
  composite FKs reject another school's categories.
* Server actions re-check edit rights and confirm a row was actually written (RLS denials surface as
  a clear message instead of a false "Saved").

**Tests.**
* pgTAP `02_activity_profiles.sql`: 36/36 (total 71 with M1).
* Vitest: 43/43 (validation, completeness, error wording, formatting, StepForm component: labels,
  accessible errors, autosave, conditional fields, published-required guard, server errors).
* Playwright: 14/14 (M1 6 + M2 8: staff sees own activities, create + autosave + reload persists,
  validation and blocked submit, complete + submit, admin review + publish, student sees it,
  preview text equals student page text, later edit of a published activity, unassigned staff 404).
* typecheck, lint, secret scan clean; production build succeeds.

**Known limitations.** Optional image/logo upload is deferred (needs a school image policy and
storage rules). Steps 5 and 6 are placeholders until Milestone 3. Staff assignment UI is Milestone 7.

**Next.** Milestone 3 - schedules, events, joining windows.
