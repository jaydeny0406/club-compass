# 011 Times in 5-minute steps, and required answers first

Requested by the product owner on 2026-12-07.

**Times of day are always in 5-minute steps, everywhere, including the calendar (Milestone 6).**
* Nobody types a time. `TimeField` (`src/components/forms/time-field.tsx`) has scrollable Hour and
  Minute lists and an AM/PM dropdown. Use it for every time of day. Phones show their own scrolling
  picker. An empty time starts on PM because most activities meet after school, and choosing an hour
  first sets the minutes to 00.
* `src/lib/dates/time-step.ts` holds the step (`TIME_STEP_MINUTES`) and helpers. The calendar's grid,
  drag and resize steps, and any personal events students add should use it.
* The server validates the step, and the database enforces it on `recurring_meetings` and
  `activity_events` (migration `20261208100000_five_minute_times.sql`). New tables that store a time
  of day need the same check.
* Dates, and the "hours per week" numbers, are not times of day and did not change.

**Required answers come first in every section.**
* Each questionnaire step lists its required questions before the optional ones (unit tested).
* Step 3 starts with "Meeting schedule", tagged as required, followed directly by the schedule notes,
  because either one meets the requirement.
* The "Add a meeting time" and "Add an event" forms also start with their required fields, tagged
  "Required". When a meeting "varies", the explanation becomes required and moves to the top.
