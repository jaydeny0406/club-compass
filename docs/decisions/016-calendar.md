# 016 The student's own calendar

Requested by the product owner on 2026-12-30. Migration: `20261230200000_calendar.sql`. Pictures:
[`docs/design/calendar`](../design/calendar).

Every student has a private calendar, similar to Google Calendar. It shows one week at a time, from
Sunday to Saturday. There is no day or month view.

**What is on it**

| | |
| --- | --- |
| The student's own events | Title, kind, day, start, end, once or every week, and an optional location |
| Clubs | The regular meetings and dated events of every club on Saved Activities (both "You're interested" and "Saved"), with a star |
| School | Monday to Friday during the school year, in gray |
| Days off | No school and no regular club meetings. A club event with its own date, such as a tournament, still shows, and so do the student's own events |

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
* School overlaps only with the student's own events. A club that meets at lunch, or that starts before
  the last bell, is part of the school day.
* Cancelled events and application deadlines don't overlap with anything.

**Events that repeat** do so every week, on one or more weekdays, with an optional last day. Changing or
deleting one asks: only this day, or all days. "Only this day" takes that day out of the series. When it
was changed, it becomes an event of its own.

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

**Privacy.** A calendar can only be read and changed by the student it belongs to. There is no policy
for administrators, teachers or other students in the database, on purpose. Deleting an account deletes
its calendar.

## Choices made while building it

* School and each club can be switched off. That is remembered with the account, for every device.
* Screens narrower than 1024 pixels show the week as a list, day by day, because seven columns don't
  fit.
* Clicking an empty spot opens the form with that day and time, and one hour. The end moves along with
  the start until the student picks it.
* An event ends on the day it starts, at 12:00 AM at the latest.
* The whole year is loaded at once, so going to another week needs no loading. The week is in the
  address, so it stays after a reload. A student can have up to 1000 events.
* The week grid is our own, without a calendar library. It is small, it loads fast, and no library marks
  overlaps the way we want.
* The second click of a double click is ignored in windows. Otherwise it could close the window that
  just opened, or press "All days" by accident.

## Left out

Reminders, dragging events, sharing a calendar, and a connection with Google Calendar.
