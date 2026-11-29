# Milestone 3 - Schedules, events, joining windows

**Implemented.**
* `recurring_meetings`: any number of rows per activity-year profile, each with weekdays, local
  start/end times, weekly / every-other-week / "varies" (with required explanation), date range,
  season, location, required/optional attendance, exact/approximate/tentative precision, notes.
  Supports different schedules per season (e.g. Science Olympiad's winter build sessions).
* `activity_events`: all 13 spec event types, start/end instants (UTC), all-day and multi-day,
  location, required/optional, confirmed/tentative/cancelled, description, link, travel note,
  "show on student calendars".
* Join windows on the profile: rolling join, can-join-after-start (required to publish), window
  open/close dates, note. Tryout/audition/application-deadline events feed joining.
* `src/lib/activities/join-status.ts` answers "Can I join now?" (Open now / Join any time /
  Opens on… / Closed for this season / Ask the sponsor) and "Can I still join in October?"
  (decision 003), shown on the student page, the explore card and the staff "Joining" step.
* `src/lib/dates/zoned.ts`: Intl-based school-timezone conversion (DST-safe, no hard-coded zone).
* Staff editors: questionnaire step 5 (meeting times + schedule notes) and step 6 (events,
  upcoming and past), with inline add/edit/remove and accessible validation. Spec routes
  `/schedule` and `/events` redirect to those steps.
* Student activity page now shows "When it meets", upcoming events and the joining answer; explore
  cards show a meeting summary and join status.
* Staff forms now render saved answers in the server HTML (no blank flash before JavaScript loads).

**Migrations.** `20261128300000_schedules_events_joining.sql` (and a guard tweak in the M2
migration so schedule/event edits can "touch" a profile without re-running status rules).

**Security / integrity.**
* Meetings and events are readable exactly when their profile is (published current-year for
  students; maintainers and admins otherwise) and writable only by maintainers/admins of that
  activity. Composite FK `(profile_id, activity_id, school_id)` blocks attaching rows to another
  activity or school. Ids and `created_by` are immutable; `created_by`/`updated_by` are stamped.
* Shape checks: weekly rows need days and ordered times; "varies" needs notes; events can't end
  before they start; join window can't close before it opens.
* Publish rule adds "can join after start" and a schedule (a meeting row or schedule notes); the last
  meeting of a submitted/published profile can't be removed without schedule notes.

**Tests.**
* pgTAP `03_schedules_events.sql`: 22/22 (total 93 across M1-M3).
* Vitest: 63/63 (adds timezone conversion incl. DST and non-US zones, "today" in school zone,
  schedule wording, event formatting, join status, October answers).
* Playwright: 20/20 (adds multiple schedule rows with validation and edit, event add/edit/tentative
  /remove, student sees schedule + events + "Can I still join in October?", phone-width checks with
  no horizontal scrolling for students and staff).
* typecheck, lint, secret scan clean; production build succeeds.

**Known limitations.** Calendar views and conflict detection are Milestone 6. Every-other-week rows
are described but not yet projected onto dates (needed in M6). Time-of-day buckets for filters come
with Milestone 4.

**Next.** Milestone 4 - Student Explore directory (search, filters, sorting, category colors).
