// Reads connection details from the running local Supabase stack. Local tooling only.
import { execSync } from "node:child_process";

export function localSupabaseStatus() {
  const out = execSync("npx supabase status -o json", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const start = out.indexOf("{");
  if (start === -1) throw new Error("Could not read `supabase status`. Is the local stack running (npm run db:start)?");
  const status = JSON.parse(out.slice(start));
  if (!status.API_URL || !status.PUBLISHABLE_KEY) throw new Error("Local Supabase status is missing API_URL or PUBLISHABLE_KEY.");
  return status;
}
