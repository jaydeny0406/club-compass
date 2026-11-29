# 002 Activity profiles are versioned by academic year

**Decision.** `activities` holds stable identity (name, short name, slug, type, categories, tags).
Questionnaire answers, status, recurring meetings and events live on `activity_profiles`, one row per
`(activity, academic_year)`.

**Why.** The spec requires preserving history and preparing next year without destroying the
current year. A per-year profile makes rollover a copy, keeps last year's schedule intact, and keeps
status per year (next year can be a draft while this year is published).

**Consequence.** Students read the profile for the school's current academic year. Step 1 of the
questionnaire edits the activity identity, which is shared across years.
