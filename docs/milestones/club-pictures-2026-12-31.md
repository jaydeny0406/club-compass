# Club pictures (2026-12-31)

Requested by the product owner on 2026-12-31. What was decided is in
[decision 017](../decisions/017-club-pictures.md).

## What changed

**For teachers**
* The form's step 2, "What it is", ends with "Picture". A window shows what students will see. A photo
  that is too tall or too wide can be moved until the right part shows.
* "Everyone in this picture is allowed to be shown" has to be ticked first.
* My Activities has an "Add a picture" button on clubs without one.

**For students**
* The picture is on the club's page, above the description, and on its card in Explore and on Saved
  Activities.

**For administrators**
* They can change or remove the picture of every club, in the same place as teachers.

## Updating a site that already exists

One table and one private bucket for the files are added. No answers are changed or deleted.

```powershell
npx supabase migration up
```

## Verification

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 507 of 507 pass (16 new) |
| Database tests | 333 of 333 pass (33 new) |
| Production build | pass |
| Browser tests (laptop and phone sizes) | 53 of 53 pass (4 new) |

What the checks found:
* On the computer this was built on, no picture could be saved at first. Its local database had been set
  up by a newer version of the storage service than the one that runs now, and was missing an index the
  older one needs. One command fixed that (see "When something doesn't work" in the README). A new setup
  and a hosted site don't have this problem.

## Before real students use it

Ask the school about its rules for pictures of students, and whether there is a list of students who
must not be shown.
