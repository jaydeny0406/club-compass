# 005 Experience level is one structured field

> **No longer used (decision 013, 2026-12-26):** the experience questions, their filter and the
> "Beginner friendly" badge were removed to keep the form simple.

**Decision.** A single `experience_level` (`NONE`, `BEGINNER_FRIENDLY`, `SOME_HELPFUL`, `ADVANCED`)
drives the filter, the comparison row and the beginner-friendly badge (badge = `NONE` or
`BEGINNER_FRIENDLY`). Free-text `experience_notes` explains what is required or recommended.

**Why.** Separate "beginner friendly?", "experience required" and "experience recommended" fields can
contradict each other. One field cannot.
