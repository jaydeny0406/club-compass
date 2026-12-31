# Showing Club Compass

About 8 minutes, for a dean, teachers or an administrator. A student finds a club, a teacher changes a meeting,
and an administrator keeps the overview. Everything here was tried on December 31, 2026, with the clubs that are
on this computer. All people in it are made up.

Is there an online demo already? Then the same story works there, with three Google accounts instead of the test
accounts ([how to set it up](going-online.md), step 6). You only need numbers 2 to 4 of the next part.

## Get ready (10 minutes before)

1. Start Docker Desktop. Then open PowerShell in the project folder:

   ```powershell
   .\club-compass.cmd db:start
   ```

   ```powershell
   .\club-compass.cmd dev
   ```

2. Open three windows, so that you never have to sign in while somebody is watching. In each one, go to
   `http://localhost:3000/login`, and open **Local test accounts**. The password is in
   `scripts/local-test-accounts.mjs`.

   | Window | Account | Leave it at |
   | --- | --- | --- |
   | Chrome | `student2@stu.naperville203.org` | Explore |
   | Chrome, incognito (Ctrl + Shift + N) | `sponsor@naperville203.org` | My Activities |
   | Edge | `admin@naperville203.org` | Admin |

3. Click through each window once. Pages open slowly the first time, and quickly after that.
4. Plug in the laptop, and turn off notifications.

## First, why (30 seconds)

"662 students answered my survey. 77% of them have found an activity and thought: I wish I had known about this
earlier. 14% aren't in any activity. In the comments they asked for categories, a calendar, and a way to compare.
So this is what I built."

## 1. A student finds a club (Chrome, 3 minutes)

| Do this | Say this |
| --- | --- |
| Show **Explore**, and click **STEM** | "Every club is in one place. I can look by category, by day, or by how much time I have." |
| On **Science Bowl** and **Science Olympiad**, press **Save** and tick **Compare**. Then press **Compare 2 activities** at the bottom | "I like science, but which one? One takes about an hour a week, the other up to three and a half. And only one of them is still open." |
| Open **Calendar**. Use the arrows to go to **Jan 10–16, 2027** | "School is filled in already, and so are the clubs I saved. It says that these two might be at the same time on Thursday." |
| **Add event**: "Work", kind **Work**, January 12, 4:30 PM to 7:00 PM, **Yes, every week**, **Done** | "I also have a job. It shows exactly where that overlaps, and it doesn't forbid anything. Only I can see this. Not my teachers, and not an administrator." |
| Open **Explore > Science Bowl**, and press **I'm interested**. Pick a grade and **Yes, I'm new**, type `123456` as the student ID, and press **Send** | "I don't have to find out who to ask. The teachers of the club get my details, and nobody else does." |

## 2. A teacher keeps the page right (incognito window, 2 minutes)

| Do this | Say this |
| --- | --- |
| Reload **My Activities**. Click **1 interested student** at Science Bowl | "The teacher sees who is interested, copies the emails into their own list, and marks them as added." |
| Go back, press **Edit** at Science Bowl, and choose step **3** | "This is all a teacher ever fills in: seven short steps. It saves by itself." |
| At Practice, press **Edit**. Click **Wed**, then **Thu**, so that only Wednesday is left. Press **Done** | "Practice moves to Wednesday." |
| In the student's window, reload the calendar and go to the same week | "The student's calendar already knows. No email, no new PDF. And the warning for Thursday is gone." |

## 3. An administrator keeps the overview (Edge, 2 minutes)

| Do this | Say this |
| --- | --- |
| Show **Needs your attention** | "This is the only list you have to look at. What is waiting for you, which club has no teacher, who hasn't signed in, and which pages nobody has checked this year." |
| **Invite**, then **Invite** next to a teacher | "The site writes the email, and you send it from your own mailbox." Close the window with **×** |
| **Admin > Remind**, then show **Write to all teachers** | "One email to everybody whose page wasn't checked this year." |
| **Admin > School year** | "In summer, one button starts the next year. The club pages come along, and the students' details get deleted." |
| **Admin > Import clubs** | "The school's list of clubs can be read in one go. Nobody has to type 50 clubs." Don't upload the real list. It needs the school's OK first |

## At the end, ask for three things

1. "Can the school or the district check whether students' data can be stored there? Who do I talk to?"
2. "Who would be the administrators?"
3. "Can I use the school's list of clubs to fill it in?"

## Questions they may ask

| Question | Answer |
| --- | --- |
| Is it online? | Not yet. It runs on my laptop. The steps for going online are written down |
| What does it cost? | About $45 a month for the whole school, for the database and the website |
| Who sees students' data? | "I'm interested" goes to that club's teachers and the administrators. Saved clubs and calendars are private, even from administrators |
| Who can sign in? | Only school accounts, with Google. The site stores no passwords |
| What if a teacher forgets about the page? | It says "Not checked yet" to students, and you see it in your list |
| Can students write something on the site? | Only in their own calendar, and in the short form. There are no messages or comments |
| Does it work on phones? | Yes, every page |
| Why are there no sports? | They were left out on purpose. This is for clubs and other activities |
| Who looks after it when you graduate? | That has to be decided. The guides explain everything step by step, and the accounts should belong to the school |
| Did you build this alone? | Say how it was: your idea and your decisions, built with the help of an AI |

## Put everything back

Do this afterwards, so that the next demo starts the same way.

1. **Teacher:** Science Bowl > **Edit** > step 3 > **Edit**. Click **Thu**, then **Wed**, and press **Done**.
2. **Student:** open Science Bowl, press **No longer interested**, and then **Saved**. Open Science Olympiad, and
   press **Saved**.
3. **Student:** in the calendar, click **Work > Delete > All days**.

## If something goes wrong

* **A page doesn't open:** look at the PowerShell window. If it stopped, run `.\club-compass.cmd dev` again.
* **"Something went wrong":** Docker Desktop isn't running, or is still starting. Wait, and press **Try again**.
* **Nothing works at all:** show the pictures instead:
  [a club's page](../design/club-page/1-full-club.png), [the calendar](../design/calendar/1-calendar.png),
  [the Admin page](../design/admin/1-admin.png), [the teacher's form](pictures/form.png).
* **You show it after February 25, 2027:** Science Bowl's season is over then. Go back to a week in January, or
  change the dates of its practice.
