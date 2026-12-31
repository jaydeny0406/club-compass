# 001 Stack and tooling

**Decision.** Next.js 16 App Router + React 19 + TypeScript 5, Tailwind CSS 4, Supabase
(Postgres, Auth, RLS) through `@supabase/ssr`, Zod 4, React Hook Form, Vitest + React Testing
Library, pgTAP via `supabase test db`, and Playwright for end-to-end tests.

**Details.**
* `next dev` uses **Turbopack** (since 2026-12-07); `next build` still runs with `--webpack`.
  The dev PC has an ARM (Snapdragon) chip and the portable Node under `.tools/` is x64, so it runs
  emulated. Webpack took 12-30 s to compile the first page and sometimes reloaded the page during
  sign-in. Turbopack takes about 7 s on a fresh cache and 2.4 s after a restart.
  The project's Node must be first on PATH (`club-compass.cmd` does this): Turbopack starts `node`
  from PATH, and another architecture can't load the installed native packages.
* When Supabase is unreachable, session checks give up after about 1.5 s instead of supabase-js's
  25 s of retries (`src/lib/supabase/fail-fast.ts`). Slow answers are still waited for.
* Supabase's database API (PostgREST) sometimes refuses a brand-new sign-in for a moment with "JWT
  issued at future". The server client asks again (`src/lib/supabase/retry-new-sign-in.ts`), so
  always create it with `createSupabaseServerClient`.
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
* A calendar library (FullCalendar or similar) was deferred to Milestone 6. The calendar turned out not to
  need one (decision 016).
