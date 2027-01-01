# New club pages, and "I'm interested" (2026-12-26)

Requested by the product owner on 2026-12-26. What was decided is in
[decision 014](../decisions/014-club-page-design.md) (the page) and
[decision 015](../decisions/015-im-interested.md) ("I'm interested").

## What changed

**The club page**
* A large banner in the color of the club's category, with the name, format, categories, styles,
  individual or team, and keywords.
* "About Our Club" comes first, with what practice looks like. Beside it: "Can I join?", "Meeting
  details", and "Club leadership and website".
* Coming events have a date tile each. "The school year at a glance" draws the hours per week over
  the year, with the events as pins.
* Questions nobody answered are left out, instead of saying "Not provided".
* The whole site has a new font, Outfit.

**For students**
* "I'm interested" on every published club that isn't closed for the season: a short form with name,
  grade, new or returning, and student ID number. The school email is the one they signed in with.
* Saved Activities has two lists: "You're interested" (the clubs' teachers can see it) and "Saved"
  (private).

**For teachers**
* My Activities shows how many students are interested in each club, and how many still have to be
  added to the club's own email list. The list itself has buttons to copy the emails, download a
  spreadsheet, and mark students as added.
* Students who changed their mind are listed below, so they can be taken off the email list.

**For administrators**
* The table of all activities links to the same lists.

## Updating a site that already exists

Only a new table is added. No answers are changed or deleted.

```powershell
npx supabase migration up
```

## Before real students use it

"I'm interested" is the first part of Club Compass that stores grades and student ID numbers. There
has to be a written agreement with the school or the district first, see
[decision 015](../decisions/015-im-interested.md).

## Not covered

* How many digits a student ID has at NNHS isn't confirmed. The form takes 3 to 20 letters, digits or
  dashes.
* Entries of past school years aren't deleted yet. That belongs to the yearly rollover (Milestone 7).
* Club Compass sends no emails itself. Teachers copy the addresses into their own list.

## Verification

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 404 of 404 pass (32 new) |
| Database tests | 243 of 243 pass (37 new) |
| Production build | pass; 200 page loads of every published club on it, without an error |
| Browser tests (laptop and phone sizes) | 40 of 40 pass (6 new) |

The first browser run had two failures, both in the tests themselves: one looked for the summary where
the old page had it, and the new test's helper tried to create its club in a way the database refuses.
The helper now creates the club as an administrator, with the same rules as on the site.

Pictures of seven clubs were compared with the approved design, on a laptop and on a phone. No page
scrolls sideways.
