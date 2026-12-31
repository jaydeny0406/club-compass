# 018 Tools for administrators

Requested by the product owner on 2026-12-31. Migrations: `20261231200000_admin_tools.sql` and
`20261231233000_safer_admin_tools.sql`. Pictures: [`docs/design/admin`](../design/admin). Starting a new
school year is in [decision 019](019-new-school-year.md).

**What was decided**
* The admin page starts with a to-do list. Each line has a number and one button that leads to exactly
  those clubs or people. Below are how many clubs are published, and then the tools.
* Invitations go out from the administrator's own email. The site writes the message with a private link,
  and one click opens it, ready to send. The site itself sends no email, so it costs nothing and needs no
  email service.
* Every administrator can turn a staff member into an administrator and back, or turn off someone's
  access. Students can never become administrators, and nobody can remove their own admin access.
* A club can only be deleted if it was never published. Once students have seen it, it can be hidden
  ("Mark inactive"), so nothing gets lost.

**The to-do list,** from top to bottom, and only what applies:

| Line | Counts | Button |
| --- | --- | --- |
| No school year yet, or it is over | | Enter, or Start the next one |
| Clubs waiting for review | what teachers sent in | Review |
| An import that isn't finished | | Continue |
| Clubs without a teacher | nobody has the club, and nobody is invited. Hidden clubs don't count | Assign |
| Teachers not signed in yet | people, not clubs | Invite |
| Clubs not checked this year | published pages that nobody has confirmed since they came from last year or from the school's document | Remind |
| No school hours yet | | Enter |

The list of all clubs uses the same rules (`src/features/admin/activity-filters.ts`), so a number and the
list behind it can't disagree.

**People** has three lists: teachers and administrators, teachers who haven't signed in yet, and students.
Students are searched for by name or email, 50 at a time. For a student it shows only the name, the email,
and whether their access is on. It doesn't show what they saved, and nothing from their calendar.

**Invitations**
* A teacher gets a club when an administrator enters their school email under "Who can edit", or when an
  import finds it. They don't need an invitation for that. Signing in with that address is enough.
* The private link brings them to the right school and club after signing in. It gives no rights by
  itself: with another account it only says that the invitation is for somebody else. So a forwarded link
  is harmless.
* A link works for 30 days. An older one still works after a new one was made. The database keeps only a
  fingerprint of it (SHA-256), and nobody can read that table.
* "Invited Dec 31" means that the email was opened or copied that day. The site can't know whether it was
  sent.
* A typo in an address can be fixed in one place. That also corrects it on the club's page, because
  students write to it, and in an import that isn't finished, which would bring the old one back.
* "Invite all" writes one email to everybody, with all addresses in BCC. It has the normal link to the
  school's site, because a private link is for one person.

**Categories and formats** can be added, renamed, moved up and down, and taken away. A category that is
still used asks where its clubs should go first. Nothing is deleted for good: "Bring back" is one click.
The color of a category can be changed too. No two categories have the same name. A category that is gone
can't get a new club, not even from a form that was still open in another tab. While an import isn't
finished, the categories and formats of its clubs can't be taken away.

**History** says who did what: added, changed, sent, published, hidden or deleted a club, added or removed
a teacher, changed a role or someone's access, or started a school year. Only administrators can read it,
and nobody can change it.

## Choices made while building it

* **One line per person, club and half day** for changes. The form saves by itself every few seconds, so
  every save would be far too many. The history says that somebody changed a page, not what the answer was
  before. The product spec asks for enough to find out who changed something, and no more.
* **Rules live in the database.** For example, two administrators could remove each other in the same
  second, and the school would have none left. The database lets the second one wait, and then refuses.
* **People can't be added by hand.** Everyone joins by signing in with a school account, and the role
  comes from the address (decision 006).
* **Turning access off** keeps the account, the clubs and the history. A warning names the clubs that
  would have no other teacher. Until it is back on, this teacher can't be given a club, also not by an
  import. The site says why. It doesn't list them as somebody who hasn't signed in yet, because an
  invitation wouldn't help.
* **The account of someone who left can be deleted** in Supabase (the steps are in
  [going online](../guides/going-online.md)). What they wrote on club pages stays, and the history says
  "Someone".
* **Settings:** the school's name, whether teachers can add clubs, and whether an administrator checks a
  page before students see it. Which email addresses can sign in, and the time zone, are set once when the
  school is set up, because a mistake there could lock everybody out.
* **A new club of an import that isn't finished** is skipped there, not deleted. One that its teacher has
  already got from the import can be deleted.
* **Deleting a club deletes its picture first,** because nobody has the right to do that once the club is
  gone. So the database is asked before that whether the club can go (`check_delete_activity`).
