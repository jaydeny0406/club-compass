# 021 Going online, and the guides

Requested by the product owner on 2026-12-31: "A setup guide for admins, a short guide for teachers, a
script for showing the site, and steps for going online (Milestone 9)." Going online itself waits for the
owner, because it needs accounts that only they can make. No migration.

## The guides

| Guide | For |
| --- | --- |
| [Going online](../guides/going-online.md) | whoever sets the site up and runs it |
| [Administrators](../guides/admin-setup.md) | the school's administrators |
| [Teachers](../guides/teachers.md) | teachers and sponsors |
| [Showing Club Compass](../guides/demo-script.md) | a demo of about 8 minutes |

* They are text files in this project, so they change together with the site. The two for the school are
  PDF files too, because teachers don't use GitHub. `node scripts/make-guide-pdfs.mjs` makes those.
* The people in the pictures are made up.

## A demo and the real site are two separate projects

The real one belongs to the school or the district, and starts empty. So nothing made-up has to be cleaned
out of it, and students' data is never in an account that belongs to a student.

For the demo, `supabase/demo-clubs.sql` adds 14 made-up clubs. It counts all dates from the first day of
the school year, so it also fits next year. It stops at a school that has clubs already. The other file with
made-up data, `supabase/seed.sql`, is only for a developer's computer: it belongs to the test accounts.

## How it goes online

* **Supabase and Vercel, set up by hand with the guide.** It happens once per school. The school and its
  first administrator are added with SQL. A page for that would be a way to become an administrator.
* **Two settings, and both are public:** the address of the database and its publishable key.
  `NEXT_PUBLIC_SITE_URL` is gone, because nothing used it. The secret key is never needed.
* **New Supabase projects** don't give new tables any rights by themselves anymore. The migrations already
  grant every right one by one, so the site works there. The database tests pass both ways.
* **Google is the only way in.** The guide turns the email provider off, so nobody can make an account with
  a password.
* **Node.js 24** is fixed in `package.json`. The hosting service would take a newer version otherwise, and
  nothing was tested with that.

## Many people at once

* Supabase allows 150 sign-ins and renewals in 5 minutes from one internet address. All visitors reach it
  through the few addresses of the site's own server, so a school can use that up in the morning. The guide
  says where to raise it.
* The site also used to sign people out when that happened. Now it treats "too many requests" like a lost
  connection: the page says that something went wrong, and "Try again" works a moment later.
* Supabase could count every visitor separately, but then the site would need the secret key. It opens
  everything, so it stays out.
* A page waits at most 15 seconds for the database. The database itself gives up after 8, so a later answer
  never comes.

## When something goes wrong

* The page shows a code, and the log of the server has the reason next to it. Unexpected errors while saving
  are in the log too. What people typed isn't.
* There is no extra service that collects errors. It would get data about students, and the school would
  have to approve one more company.

## Requests about personal data

The guide has the SQL to show everything that is stored about somebody, and says how to delete an account.
There is no page for it in the site. It is rarely needed, and it would show an administrator the private
calendars that nobody else may see.
