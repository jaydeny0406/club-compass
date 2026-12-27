# 013 A simpler activity form

Requested by the product owner on 2026-12-26, to make adding an activity as simple as possible.
Migration: `20261226100000_simpler_form.sql`.

**The form has six sections plus review:** Name and format, What it is, Time commitment and meeting
schedule, Events, Leaders and contact, Joining, Review and publish. "Good to know" is gone.

**Removed questions** (with their database columns and answers)
* What does the group do during the year?
* Hours per week, typical and busiest (now worked out, see below), and weekend commitment
* Official school email for questions, where to go for the next meeting, how members stay in touch
* Experience needed, anything else about experience, and the maximum number of members
* Travel, dues or fees, and the notes about service hours

**Moved:** "Can students earn service hours?" is in "What it is". It is optional, and students see it
only when it is answered. The only answers are yes and no.

**Changed**
* "A mix" is no longer a style, since several styles can be chosen. "Both" (individual and team)
  stays, because that question has one answer.
* The ways to join are listed without explanations. "Other" still asks for a description.
* Student leaders have the same boxes as teachers: name, optional title, optional school email.
  Everyone at the school who can see the page sees the email. The form asks for school emails only.
  Being listed gives no editing access: a student can never edit an activity.

## Hours per week

Worked out from the meeting times (`src/lib/activities/weekly-hours.ts`) and never stored, so they
are always right when the schedule changes. Step 3 of the form shows the result.

* Every meeting counts, also optional ones. Every other week counts for half, and a monthly meeting
  is averaged over the year. The result is rounded to half hours.
* When the schedule changes during the year, students see the lightest and busiest weeks:
  "1.5–3.5 hrs/week". Weeks without any meeting, and a lighter stretch shorter than four weeks,
  don't count. With the same schedule all year there is one number: "About 1.5 hrs/week".
* A meeting counts from its start date to its end date. If those are still the whole school year and
  it has a season, the season counts instead: fall until November, winter December to February,
  spring March to May, summer June and July.
* "At least 1.5 hrs/week" when another meeting varies or has no end time. "Varies" when all of them
  do. "Not provided" when nothing is known.
* Events, such as a tournament on a Saturday, are not included.
* The Explore filter and "Lowest time commitment" use the busiest weeks, so "Under 2 hrs/week" never
  leads to a club that sometimes takes more.

## What else changes for students

* Explore no longer has the "Experience needed" and "Has weekend commitments" filters. Weekend
  meetings can still be found under Time of day. "Earns service hours" stays.
* The "Beginner friendly" badge is gone, and Compare has no experience, travel or dues rows.

## Importing a school's document (decision 012)

* What a club does during the year is added to the end of its summary, as far as that fits in 200
  words.
* Everything pages have no place for (travel, dues, experience, a member limit, a club email, how
  members get news, details about service hours) stays off the page. The administrator sees it on
  the club's card under "In the document, but not on the page".
* Student leaders are still imported without emails, because student emails are taken out of the
  document first. When an administrator replaces a page's answers with the document's, an email that
  staff typed for the same student stays.

## The old answers

They were deleted on purpose. Before running the migration on a site with real answers, save a copy
first: `backups/` is ignored by git, because it holds the school's data.
