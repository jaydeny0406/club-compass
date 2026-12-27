# 008 A short questionnaire where most questions are optional

> **Updated 2026-12-26 (decision 013):** more questions were removed, and hours per week are worked
> out from the meeting times.

**Decision (product owner, 2026-11-29).** Staff are busy and won't fill in long forms, so:

* The questionnaire has six sections plus "Review and publish":
  1. Name and type
  2. What it is
  3. Time commitment and meeting schedule
  4. Events
  5. Leaders and contact
  6. Joining
  7. Review and publish
* **Required to publish:** name, type, main category, one-sentence summary, and a schedule (at least
  one meeting time, or schedule notes). Everything else is optional; the progress bar shows the
  share of questions answered to encourage, not force, completeness. Enforced by
  `private.profile_missing_fields()` and mirrored in the questionnaire definition.
* **Removed:** main goals, "what kind of student might enjoy this", travel required, overnight
  travel, "commitment changes by season", busiest periods, and the whole costs/practical-details
  section (fees, equipment, transportation, fundraising). The columns were dropped.
* "Overall, this activity is…" allows several choices (`natures`).
* **Everything auto-saves**: question pages save as you type; meeting times and events save on their
  own once complete (there are no Save/Add buttons, only "Done").

Supersedes the required-field list in the architecture package (section 8). Replaces part of
decision 005's assumptions about `experience_level` being required (it is now optional).

**Addendum (2026-11-30).** New required question in "What it is", right after "Overall, this
activity is…": **This activity is…** Individual-based / Team-based / Both (`team_format`). It is
shown on the activity page and in Compare, and Explore has an "Individual or team" filter where
"Both" matches either choice.
