# 004 Staff edits to a published activity go live immediately

**Decision (default, awaiting product confirmation).** The first publish needs admin approval when the
school has `require_review = true`. After an activity is published, staff edits keep it published and
are visible to students right away. `updated_at` / `updated_by` record every change. Admins can
unpublish or return a profile for revision at any time.

**Why.** The spec makes staff the source of truth and requires them to update information later without
developer or admin help. Re-review on every edit would make small corrections (a room change) slow.
