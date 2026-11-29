// Creates local test accounts for every role in both demo schools and assigns staff to activities.
// LOCAL DEVELOPMENT ONLY: it refuses to run against anything but a local Supabase stack.
//
// Accounts and the local-only password are defined in scripts/local-test-accounts.mjs.
import { createClient } from "@supabase/supabase-js";
import { localSupabaseStatus } from "./lib-supabase-status.mjs";
import { PASSWORD, TEST_USERS } from "./local-test-accounts.mjs";

const status = localSupabaseStatus();
const url = new URL(status.API_URL);
if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
  console.error(`Refusing to seed users into non-local Supabase at ${url.hostname}.`);
  process.exit(1);
}
const admin = createClient(status.API_URL, status.SECRET_KEY ?? status.SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserId(email) {
  for (let page = 1; page < 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

for (const u of TEST_USERS) {
  let id = await findUserId(u.email);
  if (!id) {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: u.name },
    });
    if (error) throw error;
    id = data.user.id;
  } else {
    const { error } = await admin.auth.admin.updateUserById(id, { password: PASSWORD, email_confirm: true });
    if (error) throw error;
  }

  const { error: mErr } = await admin
    .from("school_memberships")
    .upsert({ school_id: u.school, user_id: id, role: u.role, is_active: true }, { onConflict: "school_id,user_id" });
  if (mErr) throw mErr;

  for (const [slug, title] of u.activities ?? []) {
    const { data: activity, error: aErr } = await admin
      .from("activities").select("id").eq("school_id", u.school).eq("slug", slug).single();
    if (aErr) throw aErr;
    const { error: sErr } = await admin
      .from("activity_staff")
      .upsert({ activity_id: activity.id, user_id: id, school_id: u.school, title }, { onConflict: "activity_id,user_id" });
    if (sErr) throw sErr;
  }
  console.log(`  ${u.role.padEnd(7)} ${u.email}`);
}
console.log(`Seeded ${TEST_USERS.length} local test accounts. Password: LOCAL_TEST_PASSWORD or the script default.`);
