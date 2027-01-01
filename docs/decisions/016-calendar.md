# 016 A private calendar

Requested by the product owner on 2026-12-30, and changed on 2026-12-31: events save by themselves, and
teachers and administrators have a calendar too. Migrations: `20261230200000_calendar.sql` and
`20261231010000_calendar_for_everyone.sql`. Pictures: [`docs/design/calendar`](../design/calendar).

Every account has a private calendar, similar to Google Calendar. It shows one week at a time, from
Sunday to Saturday. There is no day or month view.

**What is on it**

| | |
| --- | --- |
| Your own events | Title, kind, day, start, end, once or every week, and an optional location |
| Clubs | The regular meetings and dated events of every club on Saved Activities (both "You're interested" and "Saved"), with a star. For a teacher, also the clubs they run, even before students can see them |
| School | Monday to Friday during the school year, in gray |
| Days off | No school and no regular club meetings. A club event with its own date, such as a tournament, still shows, and so do your own events |

**There is no Save button.** An event is saved as soon as its title, day and times are filled in, and so
is every change after that, about one second later. A line at the bottom of the window always says how it
stands: "Saved", or what is still missing. "Done" only closes the window. A new event can be taken back
with "Cancel", or with "Delete" once it is saved. Meetings and events in the club form work the same way,
with the same code (`src/components/forms/use-autosave.ts`); their buttons are "Discard" and "Remove". The
school's hours and days off keep their Save button, because they change every calendar in the school.

**Nobody gets to see old answers.** An event that was just changed and is opened again shows "Saving…"
instead of "Change" until the calendar has the new version. When that one is on another day, the window
closes. In the club form, "Done" closes a meeting or an event together with the new list, and one that
someone left for another one says "Saving…" until then. Otherwise a form could open with the old answers, and
the next change would save them again.

**Kinds:** Club, Sport, Recreation, Work, Volunteering, Family and Other, each with its own color. None
of them is red, because red is for overlaps.

**Overlaps**
* Two things overlap when each starts before the other one ends. When one ends as the other starts,
  that is no overlap.
* They are red, with a warning sign and words, so the color is never the only sign. A box on top lists
  what overlaps and when, and stripes mark exactly that part of each event.
* They are a warning. Nothing is ever blocked.
* "Might overlap", with a dashed line, when a time isn't certain: it is approximate, not confirmed, has
  no end, lasts all day, or it is a "maybe" (see below).
* School overlaps only with your own events. A club that meets at lunch, or that starts before the last
  bell, is part of the school day.
* Cancelled events and application deadlines don't overlap with anything.

**Events that repeat** do so every week, on one or more weekdays, with an optional last day. Changing or
deleting one asks: only this day, or all days. "Only this day" takes that day out of the series. When it
was changed, it becomes an event of its own. A day that was taken out stays out, also when someone presses
"No, just once" and changes their mind before they close the window. It comes back when they pick exactly
that day as the first one.

**Clubs that meet every other week** show in the right weeks once the teacher has entered the date of
the first meeting. The form starts out with the first day of the school year, so that date, or none,
says nothing about the weeks. Such a club shows every week as a "maybe", with a dashed line.

**Clubs whose meeting times vary** can't be drawn. They are named below the calendar.

**School hours and days off**
* Administrators enter them under Admin → School hours: a start and an end for each weekday (or no
  school on that day), and the days off with a name.
* Every member of the school can read them. They hold nothing private.
* Until there are any hours, calendars show no school, and the admin page says so.
* Explore's "time of day" filter goes by the same hours.
* Naperville North has school from 7:45 AM to 3:10 PM, and on Wednesdays from 9:00 AM to 3:10 PM
  (confirmed by the product owner on 2027-01-01). The starter data in `supabase/` has these hours too.

**Privacy.** A calendar can only be read and changed by the person it belongs to. There is no policy
for anybody else in the database, on purpose, not even for administrators. Deleting an account deletes
its calendar.

## Choices made while building it

* School and each club can be switched off. That is remembered with the account, for every device.
* Screens narrower than 1024 pixels show the week as a list, day by day, because seven columns don't
  fit.
* Clicking an empty spot opens the form with that day and time, and one hour. The end moves along with
  the start until someone picks it.
* A new event starts out as the kind "Other", so that a title and the times are enough to save it.
* Changing "only this day" of an event makes that day an event of its own with the first change that is
  saved. Opening the form without changing anything changes nothing.
* When the window is closed right after a change, the change is still saved. If that doesn't work, or an
  answer is missing, the calendar says so. Closing the whole tab before it is saved asks first.
* After saving, the calendar goes to the day of the event. Someone who has gone on to another week in the
  meantime stays there.
* A teacher's own clubs have a "Change" button, which opens the right step of the club form.
* An event ends on the day it starts, at 12:00 AM at the latest.
* The whole year is loaded at once, so going to another week needs no loading. The week is in the
  address, so it stays after a reload. An account can have up to 1000 events.
* The week grid is our own, without a calendar library. It is small, it loads fast, and no library marks
  overlaps the way we want.
* The second click of a double click is ignored in windows. Otherwise it could close the window that
  just opened, or press "All days" by accident.

## Left out

Reminders, dragging events, sharing a calendar, and a connection with Google Calendar.
