# Milestone 6 - Personal calendar and overlaps (2026-12-30)

Requested by the product owner on 2026-12-30. What was decided is in
[decision 016](../decisions/016-calendar.md). Pictures are in
[`docs/design/calendar`](../design/calendar).

## What changed

**For students**
* "Calendar" in the menu: one week at a time, with arrows and a "Today" button. Laptops show seven
  columns, phones and tablets a list, day by day.
* "Add event" asks for a title, the kind (Club, Sport, Recreation, Work, Volunteering, Family or Other),
  the day, start and end in 5-minute steps, whether it repeats every week, and a location.
* Clubs on Saved Activities appear by themselves, and so do school and days off. School and each club
  can be switched off.
* Everything that overlaps is red. A box on top says what overlaps, on which day and when. Nothing is
  blocked.
* Changing or deleting an event that repeats asks: only this day, or all days.
* Nobody else can see a calendar, not even an administrator.

**For administrators**
* Admin → School hours: when school starts and ends on each weekday, and the days off.

**For teachers**
* A club that meets every other week: the form now asks for the date of the first meeting, so that
  calendars show the right weeks.

**Elsewhere**
* Explore's "time of day" filter goes by the school's own hours.
* On phones, "Sign out" moved next to the school's name, so the whole menu fits.

## Updating a site that already exists

Only new tables are added. No answers are changed or deleted.

```powershell
npx supabase migration up
```

After that, an administrator enters the school's hours and days off under **Admin → School hours**.
Until then, calendars show no school.

## Before real students use it

* The demo data has 7:45 AM to 3:10 PM for Naperville North, from decision 009. Check that with the
  school. Late-start days and finals need their own look: a weekday has the same hours all year.
* Enter the real days off. None are filled in.

## Acceptance, from the product spec

| Rule | Checked by |
| --- | --- |
| Work on Monday, Wednesday and Friday from 5 to 7 works | unit, component and browser tests |
| Overlaps are exact, with the day and the time | unit and browser tests |
| Events that only touch don't overlap | unit and browser tests |
| Warnings never block anything | browser test: both stay after a reload |
| A student can't read another student's calendar | database tests, also for teachers and administrators |

## Verification

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 475 of 475 pass (71 new) |
| Database tests | 296 of 296 pass (53 new) |
| Production build | pass; on it, the calendar opens in 0.4 seconds, and another week shows in 0.02 seconds |
| Browser tests (laptop and phone sizes) | 47 of 47 pass (7 new) |

What the checks found, all fixed:
* Choosing "Yes, every week" in the form crashed the page.
* Hiding one of the demo clubs wasn't saved, because the check of a club's ID was too strict.
* The second click of a double click could close a window that had just opened, or press "All days".
* The "Overlap" label could end up below the last hour of the grid.
* An older browser test failed because it expected a test student without any saved clubs. It now looks
  only at the club it saves itself.

## Changed on 2026-12-31

* **No Save button.** Events save by themselves as soon as the title, day and times are filled in, and
  after every change. The window always says whether everything is saved.
* **A calendar for every account.** Teachers and administrators have one too, just as private. The clubs
  a teacher runs are on it by themselves, with a "Change" button that opens the club form.
* Meetings and events in the club form use the same code for saving now. Their "Discard" button becomes
  "Remove" once a new one is saved.

Update an existing site with `npx supabase migration up`. It changes no answers.

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 491 of 491 pass (16 new) |
| Database tests | 300 of 300 pass (4 new) |
| Production build | pass |
| Browser tests (laptop and phone sizes) | 49 of 49 pass (2 new) |

## Not covered

* Reminders, dragging events, and a connection with Google Calendar.
* Past days off stay in the list until the next school year starts. Deleting old events belongs to the
  yearly rollover (Milestone 7).

**Next.** Milestone 7 - the admin portal: assignments, invitations, yearly rollover and stale pages.
