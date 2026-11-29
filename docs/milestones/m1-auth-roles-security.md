# Milestone 1 - School, auth, roles, and security

**Implemented.**
* Tenancy: `schools` (timezone, student/staff email domains, staff-create and review settings),
  `academic_years` (one current per school), `user_profiles` (auto-created from `auth.users`),
  `school_memberships` (STUDENT / STAFF / ADMIN).
* Activity identity needed for the "staff cannot edit unassigned activity" gate: `activity_types`,
  `categories` (default taxonomy seeded per new school), `activities`, `activity_staff`.
* Google sign-in (Supabase OAuth) with `/auth/callback`, plus a local-only password form for seeded
  test accounts. `claim_school_memberships()` maps verified email domains to STUDENT/STAFF.
* Protected layouts: `/s/[schoolSlug]` requires an active membership; `/staff` and `/admin` areas
  require roles; unauthorized users go to `/s/…/denied` or `/no-access`. Proxy refreshes sessions and
  redirects signed-out visitors to `/login?next=…` (open-redirect safe).
* Local tooling: `db:seed-users` creates 9 test accounts across two schools with staff assignments.

**Migrations.** `20261128100000_tenancy_roles.sql`.

**Security rules.** RLS on every table; all default grants revoked and re-granted per column.
Predicates in non-exposed `private` schema. Composite FKs block cross-school references. Triggers make
ids/`school_id` immutable, require maintainers to be active staff/admins of the same school, and stop
admins removing their own admin access. Claim RPC never grants ADMIN or changes existing memberships,
ignores unverified emails and look-alike domains.

**Tests.**
* pgTAP `01_tenancy_roles.sql`: 34/34 pass (claiming, self-promotion, visibility, staff vs unassigned,
  cross-school staff/admin, anon limits, integrity guards).
* Vitest: 14/14 (portal access matrix, open-redirect guard).
* Playwright (Edge, Chromebook viewport): 6/6 (signed-out redirect, student/staff/admin landing and
  denials, cross-school admin blocked, no secret or service_role in delivered HTML/JS).
* typecheck, lint, secret scan clean; production build succeeds.

**Known limitations.** Google sign-in needs an OAuth client (README "Google sign-in"); it is wired
but not exercised by automated tests. Admin UI for memberships is Milestone 7.

**Next.** Milestone 2 - staff activity creation and maintenance.
