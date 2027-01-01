# 009 Explore filters, My Plan and Compare

Confirmed by the product owner on 2026-11-29.

> **Updated 2026-11-30 (decision 010):** "My Plan" is now "Saved Activities" (`/saved`), "type" is
> "Activity format", the filters collapse and follow a new order, and search no longer covers the
> removed short name, description and "what students do" answers.
>
> **Updated 2026-12-26 (decision 013):** the experience and weekend commitment filters and the
> experience row are gone. Weekly hours are worked out from the meeting times, and the filter and sort
> use the busiest weeks.
>
> **Updated 2026-12-26 (decision 015):** Saved Activities also shows the clubs a student is interested
> in, on top. Only that list is visible to the clubs' teachers. The saved list stays private.
>
> **Updated 2026-12-30 (decision 016):** "time of day" goes by the school's own hours, which an
> administrator enters on "School hours". The bell times below count until then. The real hours of
> Naperville North, with the later start on Wednesdays, are in that decision.

**Explore (Milestone 4)**
* Filters: category (shown as color-coded buttons with counts), type, meeting day, time of day,
  weekly hours, experience needed, how to join, "Can I join?", season, weekend commitments, and
  competitive or not. The spec's travel and fee filters are left out because those questions were
  removed (decision 008).
* Time of day, from a weekly meeting's start time (NNHS bell times):
  * before school: before 7:45 AM
  * during the school day: 7:45 AM to 3:10 PM
  * after school: 3:10 to 6:00 PM
  * evening: 6:00 PM or later
  * weekend: any Saturday or Sunday meeting.
  Meetings marked "varies" have no time of day.
* Weekly hours groups use the "typical week" answer: under 2, 2–5, 5–10, 10+. Activities without
  an answer are left out of a filter on that question.
* Filters combine with AND across groups and OR within a group. A year-round activity matches every
  season.
* Sort: A–Z (default), lowest time commitment (unanswered last), soonest join deadline (the next
  sign-up window close or tryout/audition/application date), recently updated.
* Search matches every word (any order, case and accents ignored) across name, short name, type,
  summary, description, what students do, categories and keywords.
* The search, filters and sort all live in the URL, so a filtered list can be shared or bookmarked.

**My Plan and Compare (Milestone 5)**
* Each user gets one private list per school, "My Plan", created on their first save. The tables
  allow more lists later. Everyone (students, staff, admins) can save. Only the owner can read their
  list; there are no staff or admin policies on these tables.
* Compare takes 2–4 activities picked with a "Compare" checkbox (Explore, My Plan, activity page).
  The picks are remembered for the browser tab. The compare page link (`?ids=`) can be bookmarked or
  shared, and only shows activities the viewer is allowed to see.
* Compare rows line up side by side: what it is, what students do, type and categories, style,
  meeting schedule, weekly hours, season, experience, how to join and dates, can I join now, can I
  join in October, upcoming events, current members, and contact. Missing answers read
  "Not provided". Nothing is ranked or scored. On a phone, the table scrolls sideways inside its box
  with the row labels pinned.
