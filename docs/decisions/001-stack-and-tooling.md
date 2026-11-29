# 001 Stack and tooling

**Decision.** Next.js 16 App Router + React 19 + TypeScript 5, Tailwind CSS 4, Supabase
(Postgres, Auth, RLS) through `@supabase/ssr`, Zod 4, React Hook Form, Vitest + React Testing
Library, pgTAP via `supabase test db`, and Playwright for end-to-end tests.

**Details.**
* `next dev` / `next build` run with `--webpack`. Turbopack is the Next 16 default, but webpack is
  the more predictable choice on this Windows machine with a portable Node install under `.tools/`.
* Next 16 renamed middleware to **proxy** (`src/proxy.ts`). Request APIs (`cookies()`, `params`,
  `searchParams`) are async only.
* Supabase CLI 3 uses `supabase/config.jsonc`. The local stack uses the `club-compass-v3` project
  id on ports 553xx so it does not collide with other local Supabase projects.
* Playwright runs against the installed Microsoft Edge (`channel: "msedge"`) so no browser download
  is needed on Windows; set `PLAYWRIGHT_CHANNEL=chromium` to use Playwright's own Chromium elsewhere.
* **Windows Application Control.** This development PC blocks unsigned native Node add-ons
  (`rolldown` and `@rollup/rollup-win32-*` are refused; Next's SWC, Tailwind's oxide and esbuild load
  fine). So unit tests use **Vitest 3 on Vite 7** with `rollup` overridden to the pure-WASM
  `@rollup/wasm-node` (`package.json` → `overrides`). Vitest 4+/Vite 8 need `rolldown` and will not
  start here. Revisit when those bindings are signed or on CI/Linux.
* TypeScript is pinned to 5.x because the Next 16 ESLint/TypeScript tooling targets it.
* A calendar library (FullCalendar or similar) is deferred to Milestone 6, where it is first needed.
