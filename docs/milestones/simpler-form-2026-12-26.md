# A simpler activity form (2026-12-26)

Requested by the product owner on 2026-12-26. The full list of what was removed, and how hours per
week are worked out, is in [decision 013](../decisions/013-simpler-form.md).

## What changed

**For teachers**
* 15 answers fewer to fill in. "Good to know" is gone, so there are six sections plus review. "Can
  students earn service hours?" moved to "What it is".
* Nobody types hours per week anymore. The site works them out from the meeting times, and shows the
  result in the form.
* Student leaders have the same boxes as teachers: name, optional title, optional school email.
* The ways to join are a plain list, and "A mix" is no longer a style.

**For students**
* Pages are shorter. Hours per week are a range when the schedule changes during the year, such as
  "1.5–3.5 hrs/week" for Science Olympiad.
* The "Beginner friendly" badge and the "Experience needed" and "Has weekend commitments" filters are
  gone, because their questions are.

**For administrators**
* When importing a school's document, what a club does during the year goes into its summary. What
  pages have no place for, such as dues and travel, is listed on the club's card under "In the
  document, but not on the page".

## Updating a site that already exists

The migration **deletes** the removed questions with their answers. Save a copy of the database
first (the `backups/` folder is ignored by git), then:

```powershell
npx supabase migration up
```

On the owner's computer a copy was saved before the change, with every table and a spreadsheet of only
the removed answers (13 clubs).

## Not covered

* Reading a real document with the live AI service is still untested, because there is no AI account
  yet. Its instructions changed with this round, and were only checked with the made-up directory.

## Verification

| Check | Result |
| --- | --- |
| Type check, lint, secret scan | pass |
| Unit tests | 372 of 372 pass |
| Database tests | 205 of 205 pass |
| Production build | pass |
| Browser tests (laptop and phone sizes) | 34 of 34 pass |
| Example data (`supabase/seed.sql`) in an empty copy of the database | loads |

The first browser run had three failures, all in the tests themselves: an old question label, a step
number that no longer exists, and a count that skipped closed groups. They were fixed, and every
browser test was run again.
