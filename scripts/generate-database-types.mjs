// Regenerates src/types/database.ts from the local database schema.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const isWindows = process.platform === "win32";
const out = execFileSync(isWindows ? "npx.cmd" : "npx", ["supabase", "gen", "types", "--lang", "typescript", "--schema", "public"], {
  encoding: "utf8",
  shell: isWindows,
  maxBuffer: 20 * 1024 * 1024,
});
writeFileSync("src/types/database.ts", out.replace(/\r\n/g, "\n"));
console.log("Wrote src/types/database.ts");
