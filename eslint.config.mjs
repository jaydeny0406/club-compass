import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**"],
    ignores: ["src/components/ui/link.tsx"],
    rules: {
      "no-restricted-imports": ["error", { name: "next/link", message: "Use Link from @/components/ui/link: it doesn't fetch pages ahead." }],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    ".tools/**",
    "next-env.d.ts",
    "src/types/database.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
