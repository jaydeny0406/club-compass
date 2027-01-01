# Putting Club Compass online

For whoever sets up the site. At the end, Club Compass has its own address, and people sign in with their
Google account. Go from top to bottom, because every step needs the one before it.

> **What was tried, and what wasn't.** Every command and every piece of SQL below was tried on December 31,
> 2026, on a copy that is set up like a new online project, and the site was installed and built on Linux, as
> the hosting service does it. The site has not been put online yet. What this guide says about Supabase,
> Vercel and Google comes from their own pages on the same day. Their menus may move.

## Before you start

### A demo, or the real thing?

| | A demo | For the school |
| --- | --- | --- |
| What is on it | made-up clubs | real clubs, and students' names, emails, grades and student IDs |
| Who signs in | you, and people you choose | everybody with a school account |
| Who has to agree first | your parents, if you are under 18 | the school **and** District 203, in writing |
| Whose accounts | yours | the school's or the district's. At least two adults can sign in to each one |
| Costs | nothing | about $45 a month: $25 for Supabase Pro and $20 for Vercel Pro |

Start with the demo. For the school, go through this guide again with new, empty projects. Then nothing
made-up is left in it, and the accounts belong to the school from the beginning.

**The free plans are fine for a demo, but not for students' data:**
* Supabase pauses a free project after a week without visitors, and makes no backups of it.
* Vercel's free plan is only for personal, non-commercial use. Vercel may also use what is uploaded there to
  train AI models.

Vercel's terms ask for an age of at least 16.

### What the school has to decide first

Only for the real thing. Ask early, because this takes longer than all the steps together.

1. **May the site store students' data?** Somebody at the school saying yes is a good start, but not enough.
   Illinois has a law about websites that hold it (SOPPA): there has to be a **written agreement** with the
   school or the district before any of it goes in. Names, emails, student IDs and photos all count. Only
   certain employees are allowed to sign. The district knows who, and what exactly has to be signed. This is
   what the site stores:

   | What | Who can see it |
   | --- | --- |
   | Name and school email of everybody who signs in, from Google | administrators |
   | Saved clubs, and the personal calendar | only that person, not even an administrator |
   | "I'm interested": name, email, grade, student ID | the teachers of that club, and administrators. It is deleted when the next school year starts |
   | Club pages, with the names and emails of teachers, and of student leaders if the school wants that | everybody who is signed in at the school |
   | One picture per club | everybody who is signed in at the school |
   | Who changed which page, and when | administrators |

   Whoever can sign in to the Supabase account can see all of it. So keep that group small.

   The site has no ads, doesn't track anybody, stores no passwords and sends no emails. The data is at
   Supabase, in the region from step 1. Vercel runs the website. Google does the sign-in.
2. **Whose photos can't be shown?** Some families don't want their child in pictures. Teachers have to know
   that list.
3. **Who are the administrators?** At least two, so that one can be sick. They need a teacher's account.
4. **May an AI service read the club document?** Only if you want to import it (step 9). Names in it are sent
   to Anthropic, which keeps them for up to 30 days. Student emails and phone numbers are taken out first.

## Step 1: The database

1. Make an account at [supabase.com](https://supabase.com). Turn on two-step sign-in in your
   [account settings](https://supabase.com/dashboard/account/security).
2. Press **New project**:
   * **Database password:** let the page make one, and keep it in a password manager.
   * **Region:** East US (North Virginia). The website will run next to it. You can't change this later.
   * **Automatically expose new tables** can stay off. The site doesn't need it.
3. Open PowerShell in the project folder (in VS Code: **Terminal > New Terminal**) and sign in there too:

   ```powershell
   .\club-compass.cmd supabase login
   ```

4. Look at the address of your new project in the browser. It has the project's ID in it, 20 letters long. Put it
   in the place of `PROJECT-ID`:

   ```powershell
   .\club-compass.cmd supabase link --project-ref PROJECT-ID
   ```

   If it asks for the database password, use the one from number 2.

5. See what is going to happen. This changes nothing yet:

   ```powershell
   .\club-compass.cmd supabase db push --remote --dry-run
   ```

   It lists 20 files or more. The first one is `20261128100000_tenancy_roles.sql`.
6. Do it, and answer `y` if it asks:

   ```powershell
   .\club-compass.cmd supabase db push --remote
   ```

**You should see** "Remote database is up to date" when you do number 5 again.

> **Three things never to do with the online database.** `supabase db reset --remote` deletes everything in
> it. `supabase config push` replaces its settings with those of your own computer. And don't change tables
> in the dashboard, because the next update expects them as they are.

## Step 2: Signing in with Google

1. In Supabase, open
   [Authentication > Sign In / Providers > Google](https://supabase.com/dashboard/project/_/auth/providers?provider=Google).
   Copy the **callback URL**. It ends with `/auth/v1/callback`. Leave this page open.
2. Open the [Google Cloud console](https://console.cloud.google.com), make a project called "Club Compass",
   and go to **Google Auth Platform**:
   * **Branding:** the name "Club Compass", and an email address for questions.
   * **Audience:** "External", and then **Publish app**, so that it says "In production". If the district makes
     this project, it can choose "Internal" instead. Then only accounts of the district can sign in.
   * **Data Access:** `openid`, `email` and `profile`. The site needs nothing else.
   * **Clients > Create client:** type **Web application**. Paste the callback URL from Supabase under
     **Authorized redirect URIs**.
3. Google now shows a client ID and a client secret. It shows the whole secret **only this once**. Copy both
   into Supabase, turn Google on, and press Save.
4. On the same Supabase page, turn the **Email** provider off. Then nobody can make an account with a
   password.

## Step 3: The website

1. Sign in at [vercel.com](https://vercel.com) with the GitHub account that has this project.
2. Press **Add New > Project**, and import the repository `club-compass`.
3. Open **Environment Variables** and enter these two, for **Production** only:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://PROJECT-ID.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the publishable key from Supabase, under **Settings > API Keys**. It starts with `sb_publishable_` |

   Never enter a key that starts with `sb_secret_`. The site doesn't need it, and it opens everything. Leave
   out `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN` too: it belongs to the test accounts on your own computer.
4. Press **Deploy** and wait until it is done.

**You should see** the page "Sign in" at the address Vercel gives you, such as
`https://club-compass-abc.vercel.app`. Signing in doesn't work yet.

If you want your own address (Vercel: **Settings > Domains**), add it now, and use it in step 4.

## Step 4: Tell Supabase the address

In Supabase, open **Authentication > URL Configuration**:
* **Site URL:** `https://club-compass-abc.vercel.app`, with your own address
* **Redirect URLs:** the same address with `/**` at the end: `https://club-compass-abc.vercel.app/**`

## Step 5: Add the school

In Supabase, open the **SQL Editor**, paste this, and press Run:

```sql
insert into public.schools (slug, name, timezone, student_email_domains, staff_email_domains)
values (
  'nnhs',                            -- part of every address: /s/nnhs/explore
  'Naperville North High School',
  'America/Chicago',
  array['stu.naperville203.org'],    -- these accounts become students
  array['naperville203.org']         -- these accounts become teachers
);
```

Check the two endings letter by letter, because they decide who can sign in, and as what. The school gets its
categories and formats by itself.

## Step 6: The first administrator

1. Sign in on the new site with the account that will be the administrator.
2. Put its address into this, and run it in the SQL Editor:

   ```sql
   update public.school_memberships m set role = 'ADMIN'
   from public.user_profiles u, public.schools s
   where u.id = m.user_id and s.id = m.school_id
     and s.slug = 'nnhs' and u.email = 'name@naperville203.org'
   returning u.email, m.role;
   ```

**You should see** one row with the address and `ADMIN`. No row means that this account hasn't signed in yet,
or that there is a typo. Then open the site again: there is an "Admin" button on top now. This administrator
can add the others on the site (**Admin > People**).

<details>
<summary><strong>Only for a demo:</strong> let in an account that isn't from the school</summary>

A private Gmail account sees "Club Compass isn't set up for this account". After it signed in once, this lets
it in. Write `STUDENT` or `STAFF` instead of `ADMIN` to see the site as a student or a teacher.

```sql
insert into public.school_memberships (school_id, user_id, role)
select s.id, u.id, 'ADMIN'
from public.schools s, public.user_profiles u
where s.slug = 'nnhs' and u.email = 'somebody@gmail.com'
returning role;
```

This takes it away again:

```sql
delete from public.school_memberships m
using public.user_profiles u, public.schools s
where u.id = m.user_id and s.id = m.school_id
  and s.slug = 'nnhs' and u.email = 'somebody@gmail.com'
returning m.role;
```

</details>

<details>
<summary><strong>Only for a demo:</strong> fill it with made-up clubs</summary>

Open the file [`supabase/demo-clubs.sql`](../../supabase/demo-clubs.sql), copy everything in it, paste it into the
SQL Editor, and press Run. **You should see** a list of 14 clubs. The school year, the school hours and two
vacations are entered too, if they were missing.

The teachers of these clubs are made up as well, so nobody can sign in as one of them. To show a teacher's side,
let in an account as `STAFF` (see above). Then open Science Bowl as the administrator, and add that account under
**Who can edit**. After that, the [demo script](demo-script.md) works on the online site too.

</details>

## Step 7: Check it

| Do this | This should happen |
| --- | --- |
| Open the site in a private window | "Sign in", with only one way in: "Continue with Google" |
| Sign in as the administrator | the page "Admin" |
| Go through the [guide for administrators](admin-setup.md), up to the first club | the club is in Explore |
| Add a picture to that club (step 2 of its form) | the picture shows on its page |
| Sign in with a teacher's account | "My Activities" |
| Sign in with a student's account | "Explore". There is no "Admin" and no "My Activities" |
| Sign in with a private Gmail account | "Club Compass isn't set up for this account" |
| Open it on a phone | everything fits on the screen |

## Step 8: Before the whole school signs in

Only for the real thing.

1. **Google has to let students in.** Google blocks apps that a district hasn't looked at, for everybody who is
   marked as under 18. The district's Google administrator allows it in the Admin console: **Security > Access
   and data control > API controls > Manage App Access**. They need the client ID from step 2.
2. **Raise the limit for sign-ins.** In Supabase, open
   [Authentication > Rate Limits](https://supabase.com/dashboard/project/_/auth/rate-limits). Only 150 sign-ins
   and renewals in 5 minutes are allowed from one internet address, and all visitors of this site share a few
   addresses. Set it well above the number of students who may sign in at the same time.
3. **Use the paid plans** of Supabase and Vercel (see above).
4. **Add a second owner** to each account. In Supabase:
   [Team](https://supabase.com/dashboard/org/_/team).
5. **Only allow encrypted connections** to the database. In Supabase: **Database > Settings > SSL**.
6. **Make your first own backup** (see below), and try once whether you can load it.

## Step 9: Let the site read your club document

Only if you want to import clubs. Everything else works without it.

1. Make an account at [platform.claude.com](https://platform.claude.com). It has to belong to the school, or to
   somebody who is at least 18. Buy some credit, and set a spending limit. About 50 clubs should cost a few
   dollars.
2. Make an API key there. In Vercel, add it as `ANTHROPIC_API_KEY`, for Production only. Its name must **not**
   start with `NEXT_PUBLIC_`.
3. In Vercel, open **Deployments** and choose **Redeploy** for the newest one. New variables only count from
   the next deployment on.

## Later

### Updates

Everything that is pushed to `main` on GitHub goes online by itself, a few minutes later. The database doesn't.
So when an update has new files in `supabase/migrations`, the database comes **first**:

```powershell
.\club-compass.cmd supabase db push --remote --dry-run
```

```powershell
.\club-compass.cmd supabase db push --remote
```

After that, push the code.

**An update broke something?** In Vercel, open the project and choose **Instant Rollback** on the production
deployment. The version before it is back right away. New updates don't go online again until you undo the
rollback there. The database stays as it is.

### Backups

Supabase Pro makes one every day and keeps it for 7 days. Make one of your own before every bigger change, and
at the end of the school year. Docker Desktop has to be running:

```powershell
mkdir backups -Force
```

```powershell
.\club-compass.cmd supabase db dump --remote --data-only --use-copy --schema public,auth -f backups\2027-01-15.sql
```

**This file holds names, grades and student IDs.** Keep it on a computer of the school, never send it by email,
and delete it when you don't need it anymore. Git leaves the `backups` folder out. The pictures of the clubs
aren't in the file.

<details>
<summary><strong>Load a backup into a new, empty project</strong></summary>

1. Do step 1 of this guide with a new project. Don't add the school: it is in the backup.
2. In Supabase, press **Connect** and copy the address under **Session pooler**. Put your database password into
   it.
3. Start Docker Desktop and the database on your own computer. Its tools do the work:

   ```powershell
   .\club-compass.cmd db:start
   ```

   ```powershell
   docker cp backups\2027-01-15.sql supabase_db_club-compass-v3:/tmp/restore.sql
   ```

   ```powershell
   docker exec -it supabase_db_club-compass-v3 psql --single-transaction --variable ON_ERROR_STOP=1 --file /tmp/restore.sql --dbname "THE-ADDRESS"
   ```

   ```powershell
   docker exec supabase_db_club-compass-v3 rm /tmp/restore.sql
   ```

4. The pictures are missing now. Run this in the SQL Editor, so that the site doesn't look for them. Teachers
   can add them again:

   ```sql
   delete from public.activity_pictures;
   ```

5. Go on with step 2. In Vercel, change the two variables to the new project, and redeploy.

</details>

### When somebody reports a code

If a page can't be loaded, it shows a code, such as 465697806. In Vercel, open the project, then **Logs**, and
search for that code. The line next to it says what went wrong. Vercel keeps the logs for one hour on the free
plan, and for one day on Pro. So look soon.

### A key got into the wrong hands

Make a new one where it came from, put it into Vercel, redeploy, and then delete the old one.
* `sb_publishable_…`: this one is no secret. It is part of every page, and the database only shows people what
  they are allowed to see.
* `sb_secret_…`, the database password, or the Google client secret: change it right away, in Supabase or in
  Google Cloud.
* `ANTHROPIC_API_KEY`: at platform.claude.com.

## When something doesn't work

| What you see | What to do |
| --- | --- |
| Google says `redirect_uri_mismatch` | The callback URL at Google isn't exactly the one from Supabase (step 2). A change there can take a while |
| Google says that access is blocked | For students only: step 8, number 1. For everybody: look at "Audience" (step 2). It has to say "External" and "In production", or the account has to belong to the district |
| "We couldn't finish signing you in" | Wait a minute and try again. If a whole class signs in at once, see step 8, number 2 |
| After signing in, you land on `localhost` | The Site URL is still the old one (step 4) |
| "Club Compass isn't set up for this account" | The ending of the address isn't in the list of the school (step 5), or it was a private account. After a fix, sign in again |
| "Something went wrong" and a code | Look for the code in the logs (see above) |
| Every page says "Something went wrong" | Open the project in Supabase. If it is paused, start it again there. Nothing is lost |
| Vercel says that the build failed, and the log has "Missing environment variable" | One of the two names in step 3 has a typo. Fix it, and redeploy |
| "Documents can't be read yet" in the import | Step 9 |

## When somebody asks about their data

**What is stored about a person?** This shows everything that belongs to one account. Run it in the SQL Editor:

```sql
select jsonb_pretty(jsonb_build_object(
  'account', to_jsonb(u),
  'school and role', (select jsonb_agg(to_jsonb(m)) from public.school_memberships m where m.user_id = u.id),
  'saved clubs', (select jsonb_agg(a.name) from public.student_plan_activities s join public.activities a on a.id = s.activity_id where s.user_id = u.id),
  'interested in', (select jsonb_agg(to_jsonb(i) || jsonb_build_object('club', a.name)) from public.activity_interests i join public.activities a on a.id = i.activity_id where i.user_id = u.id),
  'calendar', (select jsonb_agg(to_jsonb(e)) from public.personal_events e where e.user_id = u.id),
  'calendar settings', (select jsonb_agg(to_jsonb(c)) from public.calendar_settings c where c.user_id = u.id),
  'can edit', (select jsonb_agg(a.name) from public.activity_staff t join public.activities a on a.id = t.activity_id where t.user_id = u.id),
  'history', (select jsonb_agg(to_jsonb(l)) from public.activity_log l where u.id in (l.user_id, l.about_user_id))
))
from public.user_profiles u
where u.email = 'name@stu.naperville203.org';
```

**Is somebody named as a student leader?** Those names were typed by teachers, and don't belong to an account:

```sql
select a.name, y.label, p.student_leaders
from public.activity_profiles p
join public.activities a on a.id = p.activity_id
join public.academic_years y on y.id = p.academic_year_id
where p.student_leaders::text ilike '%LAST NAME%';
```

**Delete an account.** In Supabase, open **Authentication > Users**, find the person, and choose **Delete user**.
Everything that belongs to the account is gone for good: saved clubs, the calendar, and every "I'm interested".
What a teacher wrote on club pages stays, and the history says "Someone". Anybody who signs in again gets a new,
empty account.

## Where this comes from

* Supabase: [plans](https://supabase.com/pricing),
  [paused projects](https://supabase.com/kb/faqs/platform/free-project-pausing),
  [backups](https://supabase.com/docs/guides/platform/backups),
  [keys](https://supabase.com/docs/guides/api/api-keys),
  [Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google),
  [addresses](https://supabase.com/docs/guides/auth/redirect-urls),
  [limits](https://supabase.com/docs/guides/auth/rate-limits)
* Vercel: [plans](https://vercel.com/pricing), [terms](https://vercel.com/legal/terms),
  [variables](https://vercel.com/docs/environment-variables/managing-environment-variables),
  [logs](https://vercel.com/docs/logs/runtime), [rollback](https://vercel.com/docs/instant-rollback)
* Google: [who can sign in](https://support.google.com/cloud/answer/15549945),
  [client secrets](https://support.google.com/cloud/answer/15549257),
  [accounts under 18](https://knowledge.workspace.google.com/admin/getting-started/editions/manage-access-to-unconfigured-third-party-apps-for-users-designated-as-under-18),
  [allowing an app](https://knowledge.workspace.google.com/admin/apps/control-which-apps-access-google-workspace-data)
* The law about students' data (105 ILCS 85):
  [what counts](https://codes.findlaw.com/il/chapter-105-schools/il-st-sect-105-85-5/),
  [the written agreement](https://codes.findlaw.com/il/chapter-105-schools/il-st-sect-105-85-15/),
  [who can sign](https://codes.findlaw.com/il/chapter-105-schools/il-st-sect-105-85-27/). Read on January 1,
  2027, in a copy from January 2025. The district knows what counts today.
