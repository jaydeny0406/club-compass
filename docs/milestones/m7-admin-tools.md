# Milestone 7 - Tools for administrators (2026-12-31)

Requested by the product owner on 2026-12-31. What was decided is in
[decision 018](../decisions/018-admin-tools.md) and [decision 019](../decisions/019-new-school-year.md).
Pictures are in [`docs/design/admin`](../design/admin).

## What changed

**For administrators**
* The admin page starts with what needs attention: clubs waiting for review, clubs without a teacher,
  teachers who haven't signed in yet, clubs nobody has checked this year. Every line has one button.
* **All clubs** has a search, groups with numbers, and buttons to invite or remind the teachers of one
  club.
* **People** lists teachers and administrators, teachers who haven't signed in yet, and students. Staff
  can be made administrators and back. Access can be turned off and on.
* **Invitations** are written by the site and sent from the administrator's own email, with a private
  link. A typo in a teacher's address can be fixed in one place.
* **Categories** and formats can be added, renamed, moved, taken away and brought back.
* **School year:** the dates, one button that starts the next year, and the settings (name of the school,
  whether teachers can add clubs, whether an administrator checks them first).
* **History:** who changed, published, hid or deleted a club, who got or lost access, and when.
* A club that was never published can be deleted, for mistakes and duplicates.

**For teachers**
* The invitation leads straight to their club, or to My Activities if they have several.
* A page that came from last year or from the school's document shows a note, with the button "Everything
  is up to date".

**For students**
* After a new school year starts, a page that nobody has checked yet says so. Calendars show its meetings
  as a "maybe".

## Updating a site that already exists

Two migrations. They change no answers. The first line of the history is whatever happens next, because
nothing was recorded before.

```powershell
npx supabase migration up
```

## Acceptance, from the product spec

| Rule | Checked by |
| --- | --- |
| An admin can fix common data problems without the database console | browser tests: wrong teacher address, wrong role, lost access, duplicate club, wrong category, wrong dates |
| Status counts are accurate | the numbers and the lists use the same rules; unit and browser tests compare them |
| The invitation flow works | browser test: write it, open the link signed out, sign in, land on the club |
| Enough is kept to find out who changed something | database and browser tests of the history |

## Verification

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 547 of 547 pass (40 new) |
| Database tests | 479 of 479 pass (146 new) |
| The local database and the migration files | identical (`supabase db diff`) |
| Two administrators remove each other in the same second | tried with two connections: the second one is refused |
| Production build | pass |
| Browser tests (laptop and phone sizes) | 60 of 60 pass (7 new) |

What the checks found, all fixed:
* Correcting the dates of the school year left meetings that run "all year" on the old dates.
* The account of someone who had ever added a club couldn't be deleted.
* A new school couldn't be added with the server key, which is how one is set up.
* On phones, the invitation window opened scrolled down to its buttons, so the message was out of sight.
* Screen readers read some buttons as one word, such as "RemindChess Club".

## Before real people use it

* Decide who the administrators are. Every one of them can see the students' names and emails, and the
  lists of interested students.
* The site can't tell whether an invitation was really sent, only that its email was opened or copied.

**Next.** Milestone 8: every page on phones and laptops, with the keyboard only, readable colors, error
messages, and speed.
