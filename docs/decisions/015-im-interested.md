# 015 "I'm interested"

Requested by the product owner on 2026-12-26. Migration: `20261226210000_activity_interests.sql`.

**Saving and being interested are two different things**
* **Save** is a private list to look at and compare later, like a shopping cart. Nobody else sees it.
* **I'm interested** sends a short form to the club, so its teachers can add the student to the club's
  email list. It is not a membership, and the site never says "join" or "joined" about it.

**The form**

| Question | |
| --- | --- |
| Name | filled in from the account, can be changed |
| School email | the one the student signed in with, can't be changed |
| Grade | 9 to 12 |
| New to this club? | new or returning |
| Student ID number | 3 to 20 letters, digits or dashes. The exact format at NNHS isn't confirmed yet |

Everything is required. The next club's form starts with the same name, grade and number.

**Who sees it:** the club's own teachers (everyone who can edit the club) and the school's
administrators. Not other students, not student leaders, not teachers of other clubs. The database
enforces this.

**Where**
* Students: a button in "Can I join?", and a list "You're interested" on top of Saved Activities. A
  club is listed there or under Saved, never twice.
* Teachers: "Interested students" for each club in My Activities. They copy the emails into their own
  email list, which is not part of Club Compass, then press "Mark as added". The next time only new
  students count as "to add". The list can be downloaded as a spreadsheet.
* Administrators: a link in the table of all activities.
* Teachers and administrators can open the form, also in the preview, but can't send it.

**Rules**
* No button while a club is closed for the season (decision 003). A student who signed up before that
  can still correct their details or change their mind.
* **No longer interested:** the student moves to a small list below the others, so the teacher can take
  them off the email list. Only the name, the email and the dates are kept. The grade, the student ID
  number and new or returning are erased right away. Someone who comes back counts as new to add.
* Lists belong to a school year. The next year starts empty.
* Deleting an account or a club deletes its entries.

**Before real students use this.** It is the first place where Club Compass stores grades and student ID
numbers, which the original plan left out on purpose. There has to be a written agreement with the school or
the district first, see the
[guide for going online](../guides/going-online.md#what-the-school-has-to-decide-first). Starting a new
school year deletes all entries of the year before ([decision 019](019-new-school-year.md)).
