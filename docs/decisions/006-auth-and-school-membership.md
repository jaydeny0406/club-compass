# 006 Sign-in and how people join a school

**Decision (confirmed by product owner 2026-11-28).**
* Production sign-in is **Google school accounts** through Supabase Auth's Google provider.
* Each school lists `student_email_domains` and `staff_email_domains`. For NNHS:
  `stu.naperville203.org` → `STUDENT`, `naperville203.org` → `STAFF`. Domains match exactly
  (`a@stu.naperville203.org` does not match `naperville203.org`).
* After sign-in, `/auth/callback` calls `claim_school_memberships()`. That `SECURITY DEFINER`
  function only acts for accounts that signed in with Google (an `auth.identities` row with provider
  `google`), so an email/password account can never gain a role from its domain. It reads the
  verified email from `auth.users` (never from the browser), and creates a
  `STUDENT` or `STAFF` membership for every school whose domain matches, only if the user has no
  membership there yet. It never upgrades, downgrades or reactivates an existing membership, and it
  can never grant `ADMIN`.
* Auto-granting `STAFF` to the teacher domain is confirmed. STAFF
  can only edit activities they are assigned to or created themselves.
* `ADMIN` is granted only by an existing admin (Admin → People, decision 018), or with SQL when a school
  is set up.
* A signed-in account with no matching domain and no membership sees a "not available for your
  account" page.
* **Local development only:** an email + password form for seeded test accounts is shown when
  `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true` and the app is not a production build. Production builds
  never render it, and hosted Supabase should keep email sign-up disabled.
* Parents will get access later through a separate sign-in (out of scope for now). Roles today: STUDENT, STAFF, ADMIN.
