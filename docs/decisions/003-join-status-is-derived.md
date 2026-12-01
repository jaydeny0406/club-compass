# 003 "Can I join?" and "Can I join in October?" are derived, not typed in

**Decision.** Staff answer structured questions (join method, rolling join yes/no/varies, can join
after the year starts, join window dates, and deadline-type events such as tryouts, auditions and
application deadlines). The answers to "Can I join now?" and "Can I still join in October?" are
computed from those fields by `src/lib/activities/join-status.ts`.

**Why.** A separate free-standing "October?" field would drift out of sync with the join window. The
computed answer is shown to staff on the questionnaire and in preview, so they can see and correct
what students will see.

**Update 2026-11-30 (decision 010).** The "can join after the year starts" question and the
sign-up window's opening date were removed. The rules are now:
1. "Can new students join at any time?" = Yes → "Join any time".
2. A sign-up deadline is set → on or before it: "Open now (sign up by …)"; after it: "Closed for this
   season", or "Ask the sponsor" if staff answered "It varies".
3. Otherwise, upcoming tryout/audition/application events → "Upcoming: … on …"; all of them past →
   "Closed for this season", or "Ask the sponsor" if staff answered "It varies".
4. Otherwise "Ask the sponsor" (staff said No or It varies but gave no dates, or didn't answer).
October: Yes for rolling join, a deadline on/after October 1, or a deadline event in October;
Maybe for "It varies" (or "No" with no dates); No when the deadline or events are before October;
Unknown when unanswered.

**Original rules (2026-11-28, superseded).**
1. Rolling join = Yes → "Join any time".
2. A join window is set → before it: "Opens on…"; inside: "Open now (join by …)"; after: "Closed for
   this season", unless staff said students can join after the year starts (then "Open now", late
   joiners welcome).
3. Otherwise, upcoming tryout/audition/application deadline events → "Upcoming: … on …"; all of them
   past → "Closed for this season", unless staff said students can join after the year starts.
4. Otherwise "Can join after the year starts" = Yes → "Open now"; No → "Closed for this season" once
   the year has started; Varies or unanswered → "Check with the sponsor".
"October" applies the same rules across October of the current academic year (the October that
falls between the year's start and end dates). Cancelled deadline events are ignored. After the
academic year's end date the status is always "Closed for this season".
