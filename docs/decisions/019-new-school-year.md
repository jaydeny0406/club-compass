# 019 Starting a new school year

Requested by the product owner on 2026-12-31. Migrations: `20261231210000_new_school_year.sql` and
`20261231233000_safer_admin_tools.sql`. Pictures: [`docs/design/admin`](../design/admin).

**What was decided**
* Last year's page stays visible, with a note such as "Not checked yet for 2027-2028". Explore is never
  empty in August.
* What students sent and wrote last year is deleted: the names, grades and student IDs from "I'm
  interested", and events in their calendars that are over. The administrator gets a clear warning first.
* Club pages and their history stay.

**How it works.** When the last day of school is over, the admin page says "The school year 2026-2027 is
over". On the School year page, an administrator enters the first and the last day of the next one. Below
that is a list of what comes along and what gets deleted. The button only works after ticking "Yes, start
the new school year". Everything happens in one step: either all of it, or nothing.

**What happens to a club page**

| | |
| --- | --- |
| Description, format, hours, who can join, contact, teachers, picture, and most other answers | come along |
| Published, draft, waiting for review, or hidden | stays the same |
| Regular meetings | come along. A meeting that lasted the whole year gets the new first and last day. Any other date moves by whole weeks, so that a Tuesday stays a Tuesday |
| Every other week | the date of the first meeting is emptied, because it is different every year. Calendars show such a club as a "maybe" until the teacher enters it |
| Events with a date, such as a tournament | don't come along |
| Student leaders, and the last day to join | are emptied |

**The note goes away** as soon as a teacher or an administrator presses "Everything is up to date", or
sends or publishes the page. It also goes away when an import replaces the days and times with the ones from
the school's new document; the teacher is still asked to check the page then. As long as the note is there:
* Students see it on the club's page, and "Last year's info" on the cards in Explore, on Saved Activities
  and in Compare.
* Calendars show the club's meetings with a dashed line, as a "maybe".
* Teachers see it on My Activities and in the form, with the button to confirm.
* Administrators see "clubs not checked this year" in their to-do list, and can write to the teachers with
  one click.

**What gets deleted, and what doesn't**
* Deleted: all "I'm interested" entries of the school, and events in students' calendars that are over.
* Kept: saved clubs, and events that go on every week without a last day, such as a job.
* Kept: the calendars of teachers and administrators. Nobody told them that anything would be deleted.
* Kept: last year's club pages, including the names of last year's student leaders. Nobody sees them on
  the site. They stay in the database as history.
* The accounts of students who graduated stay too. An administrator can turn off their access, or delete
  the account in Supabase, which deletes everything that belongs to it.

## Choices made while building it

* **Not before the last day of school.** Otherwise one wrong click in the middle of the year would delete
  every list of interested students.
* **Not while an import is unfinished,** because the import still writes to last year's pages.
* **The name of the year** ("2027-2028") comes from its dates.
* **Correcting the dates** of the current year is always possible. Meetings that began on the old first
  day or ended on the old last day move along. That doesn't count as a change to the page.
* **A page counts as checked** by a date (`last_verified_at`). The new one starts without it.
* **There is no way back** once the year has started, because the deleted entries are gone. The dates can
  still be corrected.
