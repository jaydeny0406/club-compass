# Milestone 5 - Save, My Plan, and Compare

**Implemented.**
* `student_plans` and `student_plan_activities`: one private default plan per user per school,
  created on first save. The schema supports more plans later.
* `set_activity_saved()` RPC (SECURITY INVOKER, so RLS applies) saves or unsaves an activity.
* Save button on cards and activity pages. It updates instantly and rolls back if saving fails.
* `/s/[school]/my-plan` lists saved activities, newest first. Activities unpublished since saving are
  hidden.
* Compare picker (2–4) with a sticky tray, remembered for the browser tab.
* `/s/[school]/compare?ids=…` shows a side-by-side table with aligned rows (decision 009):
  * sticky row labels; scrolls sideways on phones
  * "Not provided" for missing answers
  * no ranking.

**Migrations.** `20261129200000_student_plans.sql`.

**Security.**
* Owner-only RLS on plans and saved items, which also requires an active membership in the school.
* Saving requires that the user can currently see the activity: published, same school.
* No staff or admin access to anyone's plan.
* Composite FKs tie saved items to the owner's plan and the activity's school.

**Tests.**
* pgTAP `05_student_plans.sql` (12):
  * save/unsave
  * default plan creation
  * unpublished and other-school activities rejected
  * other students, staff and admins can't see or add.
* The privileges test now expects the four app RPCs.
* Vitest: compare rows aligned, one cell per activity, "Not provided", no ranking words, id parsing.
* Playwright:
  * save to My Plan, private from another student, unsave
  * compare two activities with schedules side by side, link survives reload
  * fewer than two visible activities shows guidance
  * phone compare page doesn't scroll the page sideways.

**Next.** Milestone 6 - personal weekly calendar and conflict detection.
