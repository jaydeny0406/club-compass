// Regenerates src/types/database.ts from the local database schema.
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const out = execSync("npx supabase gen types --lang typescript --schema public", {
  encoding: "utf8",
  maxBuffer: 20 * 1024 * 1024,
});
writeFileSync("src/types/database.ts", out.replace(/\r\n/g, "\n"));
console.log("Wrote src/types/database.ts");
