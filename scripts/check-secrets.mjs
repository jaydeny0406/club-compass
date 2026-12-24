// Fails if a secret value is committed, or if app code references server-only secrets.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split(/\r?\n/)
  .filter(Boolean)
  .filter((f) => !f.endsWith("package-lock.json") && !/\.(png|jpg|jpeg|gif|ico|woff2?)$/i.test(f));

const valuePatterns = [
  [/sb_secret_[A-Za-z0-9_-]{8,}/, "Supabase secret key"],
  [/GOCSPX-[A-Za-z0-9_-]{8,}/, "Google OAuth client secret"],
  [/sk-ant-[A-Za-z0-9_-]{8,}/, "Anthropic API key"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
  [/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]*cm9sZSI6InNlcnZpY2Vfcm9sZS[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+/, "service_role JWT"],
];
// App code (anything bundled by Next) must never touch server-only credentials.
const appCodeForbidden = [/SERVICE_ROLE/i, /SUPABASE_SECRET/i, /SECRET_KEY/, /GOOGLE_SECRET/, /NEXT_PUBLIC_ANTHROPIC/];

const problems = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  for (const [pattern, label] of valuePatterns) {
    if (pattern.test(text)) problems.push(`${file}: looks like a committed ${label}`);
  }
  if (file.startsWith("src/") && !file.includes("/test/") && !file.endsWith(".test.ts") && !file.endsWith(".test.tsx")) {
    for (const pattern of appCodeForbidden) {
      if (pattern.test(text)) problems.push(`${file}: app code references a server-only secret (${pattern})`);
    }
  }
}

if (problems.length) {
  console.error("Secret check failed:\n" + problems.map((p) => `  - ${p}`).join("\n"));
  process.exit(1);
}
console.log(`Secret check passed (${files.length} files scanned).`);
