# Club Compass architecture package

This document is the "first task" deliverable from the v3 build spec (section 20). It locks the
entity model, permissions, routes, form architecture, time model and test strategy before feature
code is written. Decisions that the spec leaves open are recorded in `docs/decisions/`.

Status: written before Milestone 1, and brought up to date with every milestone since.

---

## 1. Entity relationship model

```
schools 1──* academic_years
schools 1──* school_memberships *──1 user_profiles (1──1 auth.users)
schools 1──* activity_types
schools 1──* categories
schools 1──* activities
activities *──1 activity_types
activities *──* categories            (through activity_categories, one row flagged is_primary)
activities *──* user_profiles         (staff maintainers, through activity_staff)
activities 1──* activity_profiles     (one per academic year; holds status + questionnaire answers)
activity_profiles 1──* recurring_meetings
activity_profiles 1──* activity_events
activities 1──0..1 activity_pictures  (the files are in the private bucket club-pictures, decision 017)
activities 1──* activity_staff_invites  (editing access waiting for a teacher's first sign-in)
schools 1──* staff_invitations          (private links for those teachers, decision 018)
schools 1──* activity_log *──0..1 activities   (who changed what, decision 018)
schools 1──* directory_imports 1──* directory_import_items *──0..1 activities  (decision 012)
activities 1──* activity_interests *──1 user_profiles   (one per student and academic year, decision 015)
user_profiles 1──* student_plans *──* activities        (through student_plan_activities: the saved list)
user_profiles 1──* personal_events                      (everyone's own calendar, decision 016)
user_profiles 1──* calendar_settings                    (one per school: what is switched off)
schools 1──* school_hours, school_days_off              (they fill in the calendars, decision 016)
```

Why the profile is versioned by academic year: activity identity (name, type, categories, slug)
is stable across years, but the questionnaire answers, schedule and events change every year.
With one `activity_profiles` row per `(activity, academic_year)`, a new school year starts with a copy
of every page, and last year's page stays the way it was (decision 019).
Students always read the profile for the school's **current** academic year with status
`PUBLISHED`.

Every school-scoped row carries `school_id`. Child tables use **composite foreign keys**
`(parent_id, school_id) → parent(id, school_id)`, so the database itself guarantees that an
activity can never point at another school's category, type, academic year or staff member.

## 2. Entities, required vs optional fields

`*` = required (NOT NULL). Everything else is optional. All tables have `created_at`, and mutable
tables have `updated_at` (maintained by trigger).

| Entity | Fields |
|---|---|
| schools | id*, slug* (unique, `a-z0-9-`), name*, timezone* (IANA, validated), student_email_domains* / staff_email_domains* (text[], may be empty), staff_can_create_activities* (default true), require_review* (default true) |
| academic_years | id*, school_id*, label* (e.g. `2026-2027`), start_date*, end_date*, is_current* (max one per school) |
| user_profiles | id* (= auth.users.id), email*, display_name |
| school_memberships | id*, school_id*, user_id*, role* (`STUDENT`/`STAFF`/`ADMIN`), is_active* |
| activity_types | id*, school_id*, code*, name*, sort_order*, is_active* |
| categories | id*, school_id*, code*, name*, color_key*, sort_order*, is_active* |
| activities | id*, school_id*, slug* (unique per school), name*, activity_type_id* (shown as "Activity format"), tags* (text[]), is_retired*, created_by, updated_by |
| activity_categories | activity_id*, category_id*, school_id*, is_primary* |
| activity_staff | activity_id*, user_id*, school_id*, title (e.g. "Head coach"), created_by |
| activity_pictures | activity_id*, school_id*, file_key* (new for every picture, part of the file names), confirmed_by and confirmed_at* (who ticked that everyone may be shown) |
| activity_staff_invites | activity_id*, email* (school staff domain only), school_id*, title, created_by, invited_at (an administrator opened or copied the invitation). Turns into an `activity_staff` row when that verified address first joins the school |
| staff_invitations | id*, school_id*, email*, token_hash* (SHA-256 of the link's secret part), expires_at* (30 days), created_by. No one can read it; two functions use it |
| activity_log | id*, school_id*, activity_id (null once the club is deleted), activity_name, action*, detail, user_id (who did it), about_user_id (whom it was about) |
| directory_imports | id*, school_id*, file_name*, file_kind*, status* (`FINDING` → `READING` → `CHECKING` → `DONE`), reader* (`AI`/`PRACTICE`), ai_allowed_at (required for `AI`), source_text (erased when done), left_out*, usage* |
| directory_import_items | id*, import_id*, school_id*, position*, name*, line_ranges*, status*, mode* (`NEW`/`FILL`/`REPLACE`), activity_id, answers (erased when done), teachers*, notices*, problem, attempts* |
| activity_profiles | id*, school_id*, activity_id*, academic_year_id*, status*; questionnaire fields (all optional at the database level while drafting; see section 8); submitted_at, published_at, last_verified_at, carried_over_at (copied from last year), imported_at, review_note, reviewed_by, updated_by |
| recurring_meetings | id*, school_id*, activity_id*, profile_id*, title, recurrence_type*, weekdays* (ISO 1-7), month_weeks* (monthly meetings: 1-4, -1 = last), start_time, end_time, start_date, end_date, season, location, attendance_requirement*, schedule_precision*, notes, sort_order* |
| activity_events | id*, school_id*, activity_id*, profile_id*, title*, event_type*, starts_at* (timestamptz), ends_at, all_day*, location, attendance_requirement*, event_status*, description, external_url, travel_note, show_on_calendar* |
| activity_interests | id*, school_id*, activity_id*, academic_year_id*, user_id*, student_name*, student_email* (copied from the account), grade, is_new, student_number (all three required until the student is no longer interested, then erased), interested_at*, added_at (a teacher put them on the club's email list), withdrawn_at |
| personal_events | id*, school_id*, user_id*, title*, kind*, start_time*, end_time* (00:00 is midnight at the end of the day), start_date*, weekdays* (ISO 1-7, empty when it happens once), end_date, skipped_dates*, location |
| calendar_settings | school_id*, user_id*, show_school*, hidden_activity_ids* |
| school_hours | school_id*, weekday* (1-5), start_time*, end_time*. A weekday without a row has no school |
| school_days_off | id*, school_id*, name*, first_date*, last_date* |

Database checks enforce shape rules that never depend on the step a staff member is on: time
ranges are ordered, the summary is at most 200 words, sponsors and student leaders are lists of
`{name, title, email}` where only the name is required (decisions 010 and 013),
weekdays are 1-7, a weekly meeting has days and a start time (the end time can be missing after an
import, decision 012), and a `VARIES` meeting has an explanatory note. A `MONTHLY` meeting has
either one.

## 3. Role-permission matrix

Roles are stored in `school_memberships` and only ever read from the database. The browser never
supplies a role.

| Capability | STUDENT | STAFF | ADMIN |
|---|---|---|---|
| Read school name/slug/timezone | ✓ | ✓ | ✓ |
| Read published activities, current-year profile, meetings, events in own school | ✓ | ✓ | ✓ |
| Read unpublished profile | ✗ | assigned only | ✓ (own school) |
| Create activity draft | ✗ | if `staff_can_create_activities` | ✓ |
| Edit activity identity, profile, meetings, events, picture | ✗ | assigned only | ✓ (own school) |
| Save draft / submit for review | ✗ | assigned only | ✓ |
| Publish | ✗ | only if school has `require_review = false` | ✓ |
| Return for revision, approve, deactivate | ✗ | ✗ | ✓ |
| Choose who edits an activity (by school email) | ✗ | ✗ | ✓ |
| Import the school's club document | ✗ | ✗ | ✓ |
| Turn staff into admins and back, turn access off and on | ✗ | ✗ | ✓, but not their own admin access, and never a student's role |
| Invite teachers, fix their email address | ✗ | ✗ | ✓ |
| Change categories, formats, the school year's dates and settings; start a new school year | ✗ | ✗ | ✓ |
| Delete a club | ✗ | ✗ | only if it was never published |
| Read the history of changes | ✗ | ✗ | ✓ (own school); nobody can write it |
| Change who can sign in (email domains) or the time zone | ✗ | ✗ | ✗ (only when the school is set up) |
| Read own memberships / own user profile | ✓ | ✓ | ✓ |
| Read other users' profiles | ✗ | ✗ | members of own school |
| Anything in another school | ✗ | ✗ | ✗ |
| Have a private calendar | ✓ | ✓ | ✓ |
| See or change someone else's calendar or saved list | ✗ | ✗ | ✗ |
| Read the school's hours and days off | ✓ | ✓ | ✓ |
| Change the school's hours and days off | ✗ | ✗ | ✓ |
| Say "I'm interested", correct it, take it back | own only | ✗ | ✗ |
| See a club's interested students, mark them as added | ✗ | assigned only | ✓ (own school) |

`ADMIN` is the school-level operations role. It can later be split into `SCHOOL_ADMIN` and
`PLATFORM_ADMIN` by adding an enum value and a separate platform table, without touching
activity entities.

## 4. RLS and authorization strategy

* RLS is enabled on every table in `public`. Default grants are revoked from `anon` and
  `authenticated`, then only the needed operations are granted back table by table.
* Permission rules live in a non-exposed `private` schema as `SECURITY DEFINER`, `STABLE` SQL
  functions with an empty `search_path`. There are two kinds (decision 020):
  * **Reading** uses lists: `private.my_schools(roles[])`, `my_clubs()`, `editable_clubs()`,
    `viewable_clubs()` and `viewable_profiles()`. Policies say `activity_id in (select
    private.viewable_clubs())`, so a list is made once per question, no matter how many rows there are.
  * **Changing** asks about one row: `private.is_member(school)`, `has_role(school, roles[])`,
    `is_admin(school)`, `is_activity_staff(activity)`, `can_edit_activity(activity)`.
  * Both kinds must agree. `supabase/tests/13_access_lists.sql` compares them.
* Cross-school isolation comes from two layers: every policy is scoped by the row's
  `school_id` through those predicates, and composite foreign keys make cross-school references
  impossible to write.
* Trigger guards cover what RLS cannot express per column:
  * ids and `school_id` are immutable after insert;
  * `activity_profiles.status` transitions follow the lifecycle matrix and check the caller's
    role (section 5); review fields are admin-only;
  * a profile can only enter `SUBMITTED`/`APPROVED`/`PUBLISHED` when the publish-required fields
    are present;
  * `activity_staff.user_id` must hold an active STAFF or ADMIN membership in the same school;
  * a club can't get a category or format that an administrator took away;
  * an admin cannot demote or deactivate their own membership, a student's role never changes, and two
    admins can't remove each other at the same moment. So a school always keeps one admin.
* Nobody signed in can add or delete a membership. People join through `claim_school_memberships`, and
  admins only change `role` and `is_active`.
* Multi-row creates that must be atomic (activity + primary category + current-year profile +
  creator assignment) go through one `SECURITY DEFINER` RPC, `create_activity_draft`, which
  re-checks permissions itself. Membership claiming after Google sign-in goes through `claim_school_memberships`, which
  only acts for Google-authenticated accounts, reads the verified email server-side and only grants `STUDENT` or `STAFF` by school email domain,
  never `ADMIN`, and never changes an existing membership.
* Editing access by email goes through `assign_activity_editor` (admins only, staff domains only).
  Imports are changed by `claim_import_items`, `set_import_item_target`, `finish_import_items`,
  `skip_import_items` and `remove_directory_import`, which check for an admin of that school
  themselves. Which activity an import writes to can't be changed any other way.
* Administrators' tools that change several rows at once are functions that check for an admin of that
  school themselves: `create_staff_invitation`, `fix_teacher_email`, `delete_activity`,
  `retire_category`, `retire_activity_type`, `change_school_year` and `start_school_year`. School years
  can't be changed any other way. `check_staff_invitation` tells the signed-in person only whether a link
  is theirs. `check_delete_activity` tells an administrator why a club can't be deleted, before the files of
  its picture are.
* `activity_log` is written by triggers, so no change can skip it. Changes to a page are one entry per
  person, club and 12 hours, because the form saves by itself.
* Of a school, admins can only change the name and the two settings. The server key may insert a school,
  and has the right to run the three checks that this needs, nothing else in `private`.
* Students write to `activity_interests` only through `send_interest` and `withdraw_interest`, which take
  the email from the account and check the role and that the activity is published. Teachers can only
  change `added_at`.
* The Next.js server re-checks the same rules (`src/lib/permissions`) to give friendly
  redirects, but the database is the source of truth. The service-role key is only used by local
  scripts and is never imported by app code (`scripts/check-secrets.mjs` fails the build if it is).

## 5. Activity lifecycle and academic-year rollover

Profile status (`activity_profiles.status`):

```
SETUP → STAFF_ASSIGNED → INVITED → DRAFT → SUBMITTED → APPROVED → PUBLISHED → INACTIVE
                                     ↑         │
                                     └─ NEEDS_REVISION ←┘ (admin returns it)
```

Allowed transitions:

| From | To | Who |
|---|---|---|
| SETUP, STAFF_ASSIGNED, INVITED, NEEDS_REVISION | DRAFT | assigned staff, admin |
| DRAFT, NEEDS_REVISION | SUBMITTED | assigned staff, admin |
| SUBMITTED | NEEDS_REVISION, APPROVED, PUBLISHED | admin |
| APPROVED | PUBLISHED, NEEDS_REVISION | admin |
| DRAFT, NEEDS_REVISION | PUBLISHED | assigned staff only when `require_review = false`; admin |
| PUBLISHED | DRAFT (unpublish), INACTIVE | admin |
| any | INACTIVE | admin |
| INACTIVE | DRAFT | admin |
| SETUP, STAFF_ASSIGNED, INVITED | nothing changes them by itself. Whether a club has a teacher, and whether they were invited, comes from `activity_staff` and `activity_staff_invites` |

Editing the answers of a `PUBLISHED` profile does **not** change its status: staff are the source
of truth, so corrections go live immediately (see decision 004). `published_at` records the
first publish, `updated_at`/`updated_by` record every change, and `last_verified_at` is set when
staff press "Everything is up to date" or submit/publish.

**A new school year** (decision 019) is one function, `start_school_year`, and only works after the last
day of the current year. It copies every profile and its regular meetings into the new year with the same
status, so students keep seeing the club. Dated events, student leaders and the last day to join don't
come along. It also deletes the school's "I'm interested" entries and the events in personal calendars
that are over. The copies have `carried_over_at` and no `last_verified_at`, which means "not checked yet":
students see a note on the page, on cards and in Compare, and calendars show the meetings as a "maybe".
`src/lib/activities/page-check.ts` has that rule, also for pages filled in by an import.

## 6. Route map and role-based layouts

```
/                                   school picker + sign-in entry
/login                              "Continue with Google" (+ local-only password form)
/auth/callback                      OAuth code exchange, then claim memberships by email domain
/no-access                          signed in, but no school membership
/auth/signout                       POST, clears session
/pictures/[activityId]/[file]       a club's picture, with the visitor's own rights; 404 for everyone else

/s/[schoolSlug]                     layout: must be signed in and a member; redirects to role home
  /explore                          STUDENT+ (M4 builds the full directory)
  /activities/[activitySlug]        STUDENT+  published profile view
  /account                          STUDENT+
  /invite/[token]                   where a teacher's private link leads after signing in (decision 018)
  /saved, /compare                  Saved Activities (was /my-plan, which redirects), Compare
  /calendar?week=2027-01-17         STUDENT+  your own private week calendar (decision 016)
  /staff                            layout: STAFF or ADMIN
    /activities                     My Activities
    /activities/new
    /activities/[activityId]/edit?step=1..7   questionnaire (step 3 has the schedule, step 4 the events)
    /activities/[activityId]/schedule   → redirects to edit?step=3
    /activities/[activityId]/events     → redirects to edit?step=4
    /activities/[activityId]/preview
    /activities/[activityId]/interested   students who said "I'm interested" (decision 015)
  /admin                            layout: ADMIN. To-do list, numbers, and the tools (decision 018)
    /activities?show=…&q=…          all clubs in groups, search, status, teachers, invite and remind
    /import                         upload the school's club document; earlier imports
    /import/[importId]              reading progress, then "Check the clubs", then what was added
    /school-hours                   when there is school, and the days off (decision 016)
    /people?show=waiting|students   teachers and admins, teachers not signed in yet, students
    /categories                     categories and formats
    /school-year                    first and last day, start the next year, settings
    /history?club=…                 who changed what
```

Any other address in a school shows "We couldn't find that page" with the menu around it
(`[...missing]`, `not-found.tsx`). A page that fails shows "Something went wrong" with "Try again"
(`error.tsx`). There is no `loading.tsx` on purpose (decision 020).

`src/proxy.ts` refreshes the Supabase session cookie on every request and does an optimistic
redirect to `/login` for `/s/*` when there is no session. Real checks happen in the layouts
(`requireMembership`, `requireRole`) and, finally, in RLS. When Supabase can't be reached, that is an
error, and nobody is sent to the sign-in page.

## 7. Folder structure

```
src/
  app/                    routes only; thin pages that call features/ and lib/
  proxy.ts                session refresh + signed-out redirect (Next 16 "proxy", formerly middleware)
  components/             presentational building blocks shared across features
    activity/             student-facing club page (decision 014), cards, badges
    forms/                accessible field components for plain forms, and saving by itself (use-autosave)
    layout/               school menu, sign-out button, error page, loading line
    ui/                   links, notices, windows, tables and shared class names (buttons, inputs, cards)
  features/               server actions + interactive client components, per domain
    auth/                 Google button, local test sign-in, post-sign-in routing
    activities/           queries, questionnaire actions, step form, step nav, review step
    scheduling/           meeting and event editors and their actions
    interest/             the "I'm interested" form and the teacher's list (decision 015)
    pictures/             a club's one picture: the window to choose it, and saving it (decision 017)
    calendar/             everyone's week calendar: grid, list, event form (decision 016)
    school-hours/         the administrator's page for school hours and days off
    admin/                the administrator's tools: to-do list, people, invitations, categories, school year
    import/               club document import: AI reader, practice reader, check screen (decision 012)
  lib/                    framework-free logic (unit tested)
    supabase/             server/browser clients, proxy session helper
    auth/                 session + membership loading, role guards
    permissions/          role/area rules, safe redirect paths
    validation/           zod schemas (questionnaire steps, meetings, events, calendar)
    dates/                school-timezone conversion
    activities/           questionnaire definition, completeness, lifecycle actions, join status,
                          schedule wording, formatting, friendly error messages, whether a page was checked
    admin/                the emails the site writes, private links, names of school years, the history's wording
    calendar/             what is on in a week, what overlaps, where it goes in the grid, the wording
    pictures/             which part of a photo shows, addresses, and the check of the files
    import/               reads files in the browser, takes out private details, checks the AI's
                          answers against the document, matches clubs already on the site
  types/database.ts       generated by `npm run db:types` (committed)
  test/                   Vitest unit + component tests
supabase/
  config.jsonc            local stack config (project id club-compass-v3, ports 553xx)
  migrations/             ordered SQL migrations, one per milestone (source of truth for schema)
  tests/                  pgTAP tests: roles, RLS allow/deny, isolation, privileges
  seed.sql                local demo data only
  demo-clubs.sql          made-up clubs for a demo on the internet, only for an empty school
samples/                  made-up club directory (PDF, Word, Excel, CSV) to try the import with
scripts/                  local tooling (env configure, seed users, type gen, secret scan)
tests/e2e/                Playwright journeys
docs/                     this package, decisions, milestone reports
docs/guides/              for the people who use and run the site: going online, administrators, teachers, demo
```

## 8. Staff questionnaire form architecture

> Updated by decisions 008 and 013: only the essentials are required and everything auto-saves. There
> are six sections plus review: Name and format, What it is, Time commitment and meeting schedule,
> Events, Leaders and contact, Joining, Review and publish. Hours per week are worked out from the
> meeting times.

* Nine steps, matching spec section 5. Steps 1-4, 7 and 8 are forms on
  `/staff/activities/[id]/edit?step=N`. Step 5 (schedule) and step 6 (events) are list editors on
  their own pages because each holds many rows. Step 9 is the review page.
* One zod schema per step in `src/lib/validation/activity.ts`. Draft saves validate **types and
  shapes only** (every field optional) so partial work always saves. Publish-required fields are
  declared once in `src/lib/activities/completeness.ts` and drive the progress indicator, the
  "missing" list, the completion percentage, and the submit button. The same rule is enforced
  again by a database trigger when status moves to SUBMITTED/APPROVED/PUBLISHED.
* Client forms use React Hook Form with the zod resolver. Autosave: after 1.2 s without changes
  the form calls a server action (`saveActivityStep`) that re-validates with the same schema,
  checks permissions, and writes. The header shows "Saving…", "Saved 3:42 PM" or a retry error.
  Leaving a step also saves. Someone who comes back before that is done sees the new answers as
  soon as they arrive, unless they have already typed something new.
* Only the answers that are new are written, so a teacher and an administrator who have the same
  step open don't undo each other's answers. "Continue" without a change writes nothing. A meeting
  or an event is written as a whole: when two people change the same one, the last one counts.
* Teacher-facing copy never shows database terms (no "enum", "null", "row"). Every structured
  question that might not apply offers "Varies" and/or "Not applicable".
* Preview renders the exact same `ActivityProfileView` component students see.

## 9. Scheduling, time model and conflict strategy

* Each school has an IANA `timezone`; nothing hard-codes `America/Chicago`.
* **Recurring meetings** store local wall-clock `time` values plus ISO weekdays and an optional
  local `date` range, because "Tuesdays 3:30" means 3:30 at the school regardless of daylight
  saving.
* **Dated events** store `timestamptz` (UTC). Staff type local date/time; the server converts
  with the school timezone (`src/lib/dates/zoned.ts`, `Intl`-based, DST-safe, unit tested). The UI
  formats back to the school timezone.
* **Join status** (`src/lib/activities/join-status.ts`) is a pure function of the profile's join
  fields, deadline-type events, the school's "today" and the academic year. It answers
  "Can I join now?" (Open now / Rolling / Opens on… / Closed for this season / Check with the
  sponsor) and "Can I still join in October?" with an explanation.
* **Times of day** are in 5-minute steps everywhere, including the calendar (decision 011):
  `TimeField` for input, `src/lib/dates/time-step.ts` for logic, and database checks.
* **Calendar** (`src/lib/calendar`, decision 016): pure functions that run in the browser on the
  data of the whole year, so going to another week needs no request.
  * `buildWeek` turns own events, club meetings, dated events, school hours and days off into items
    with a day and minutes after midnight.
  * `findOverlaps` compares every pair on a day with `startA < endB && startB < endA` (things that
    only touch don't overlap). An overlap is only a possible one when a time isn't certain:
    `schedule_precision`, `event_status`, a missing end, or unknown weeks.
  * `layOutDay` puts them into columns. `words.ts` has everything the page says about them.

## 10. Privacy threat review

| Threat | Mitigation |
|---|---|
| Someone else reads my calendar or saved list | Owner-only RLS on those tables (`user_id = auth.uid()`), no staff/admin policies, pgTAP deny tests |
| Staff or admin browses schedules | No policy grants it; admin UI never queries those tables. Any future support tool must be a separate, audited, consent-based design |
| School A reads School B drafts or users | All policies scoped by `school_id` membership; composite FKs; cross-school pgTAP tests |
| Self-promotion to STAFF/ADMIN | Only that school's admins can change a role, and never a student's; the claim RPC derives the role from the verified Google email domain and never grants ADMIN |
| An invitation link gets into the wrong hands | It gives no rights. What someone can edit comes from the address they sign in with. The database keeps only a fingerprint of the link, for 30 days |
| Student details pile up over the years | Starting a new school year deletes all "I'm interested" entries and the old events in students' calendars |
| Service-role key leaks to browser | Only `NEXT_PUBLIC_SUPABASE_URL` and publishable key reach the client; secret scan in `npm run check` |
| Over-collection | No GPA or demographics. Profiles hold email + optional display name only. Grade and student ID number are asked for only when a student says "I'm interested" (decision 015); that needs a written agreement with the school or the district before real students use it |
| Someone else reads the details a student sent to a club | Readable only by that student, the club's own teachers and the school's admins (RLS, pgTAP deny tests). Grade, student ID number and new/returning are erased when the student is no longer interested |
| Someone signs up another student | The email comes from the account, never from the form; only the student's own entry can be sent or taken back |
| Student leader contact details exposed | Optional and typed by staff: name, title and school email only, visible to signed-in members of the school. The database rejects any other detail, such as a phone number. Imports never add student emails (decision 013) |
| Student details in a school's document reach the AI service | Student and personal emails and phone numbers are taken out in the browser and again on the server; the admin must confirm the school allows it, enforced by the database; the file is never uploaded, and its text is erased when the import is done (decision 012) |
| A document tricks the AI into publishing something | The text is passed as information, answers have a fixed format, every fact is checked against the document, only staff-domain emails get access, and an admin checks before anything is public |
| A picture shows someone who must not be shown | The teacher has to confirm that everyone may be shown, and that is stored with their name. Pictures are never public: the same database rules as for the club decide who can open the file. Changing or removing a picture deletes its files |
| A photo gives away where it was taken | It is drawn again in the browser, and the server removes such details once more |
| Event spam / profiling | No ads, no tracking scripts, no analytics in V1 |

## 11. Migration, seed and testing strategy

* Migrations are plain SQL in `supabase/migrations`, applied with `supabase db reset` locally and
  `supabase db push` for a hosted project. Types are regenerated with `npm run db:types` and
  committed.
* `supabase/seed.sql` creates two demo schools (NNHS and a second school for isolation tests),
  academic years and representative activities. Local test accounts are created by
  `npm run db:seed-users` through the Auth admin API (never in production).
* **On the internet** (decision 021): a Supabase project and a Vercel project, set up by hand with
  `docs/guides/going-online.md`. The site needs two public settings, and an optional key for the AI
  service. The database starts empty; a demo can load `supabase/demo-clubs.sql`.
* **Errors:** a page that fails shows a code, and the server's log has the reason next to the same code.
  Unexpected database errors while saving are logged too (`describeDatabaseError`), without what was typed.
* **Backups:** daily by Supabase (paid plan), and by hand before bigger changes. The guide has the
  commands for both directions. They were tried.
* Tests:
  * Vitest unit tests for join status, schedule summaries, timezone conversion, validation
    schemas, completeness and permission helpers; React Testing Library for key form components.
  * pgTAP (`npm run db:test`) for RLS allow/deny by role and across schools, status guards,
    self-promotion, and composite-FK isolation.
  * Playwright (`npm run test:e2e`) for sign-in per role, protected routes, and the staff
    create → autosave → schedule → event → preview → submit → admin publish → student view loop.
    `tests/e2e/pages.spec.ts` opens every page on a laptop and on a phone with an automatic
    accessibility check. A new page belongs in its list.
* `npm run check` = unit tests + typecheck + lint + secret scan. Every milestone runs it plus
  `db:test`, `build` and the e2e suite.

## 12. Milestone checklist

| # | Milestone | Gate | State |
|---|---|---|---|
| 0 | Architecture & repo foundation | docs, app boots, env template, migrations folder, no secrets | done (docs/milestones/m0) |
| 1 | School, auth, roles, security | 3 roles sign in; protected routes; staff can't edit unassigned; cross-school tests pass | done (m1) |
| 2 | Staff activity creation & maintenance | create/complete/edit later; required fields validate; draft persists; preview renders | done (m2) |
| 3 | Schedules, events, joining windows | complex schedules; event CRUD; profile answers when/how to join | done (m3) |
| 4 | Student Explore directory | search, filters, sorting, category colors, detail pages | done (m4) |
| 5 | Save, Saved Activities, Compare | saved list persists; 2-4 side by side; never ranks | done (m5) |
| 6 | Personal calendar & conflicts | own events, saved clubs and school in one week; exact overlaps that never block; private | done (m6) |
| 7 | Admin portal & resilience | assignment, invitations, rollover, stale data | done (m7) |
| 8 | Mobile / a11y / performance QA | core tasks on phone and Chromebook; no critical accessibility defects; pages load reliably; errors fail gracefully | done (m8) |
| 9 | Demo data & deployment | demo data apart from real data; every step for going online written down and tried; guides for administrators and teachers; demo script; recovery instructions | done except going online itself, which needs the owner's accounts (m9) |
| 10 | Optional "Find activities that fit me" | | |
