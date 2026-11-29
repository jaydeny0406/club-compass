// Writes .env.local from the running local Supabase stack. Never writes secret/service keys.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { localSupabaseStatus } from "./lib-supabase-status.mjs";

const status = localSupabaseStatus();
const managed = {
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN: "true",
};

const lines = existsSync(".env.local") ? readFileSync(".env.local", "utf8").split(/\r?\n/) : [];
const kept = lines.filter((line) => {
  const key = line.split("=")[0]?.trim();
  return line.trim() !== "" && !(key in managed);
});
const next = [...kept, ...Object.entries(managed).map(([k, v]) => `${k}=${v}`)].join("\n") + "\n";
writeFileSync(".env.local", next);
console.log("Updated .env.local with local Supabase URL and publishable key.");
