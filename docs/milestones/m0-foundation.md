# Milestone 0 - Architecture & repository foundation

**Implemented.** Full wipe and fresh start from the v3 spec. Architecture package
(`docs/architecture.md`), decision records 001-007, Next.js 16 + React 19 + TypeScript + Tailwind 4
skeleton with design tokens (category palette, focus styles, skip link), Supabase CLI project
(`supabase/config.jsonc`, project id `club-compass-v3`, ports 553xx, Google provider wired to
git-ignored env vars), migrations and tests folders, env template, local tooling scripts
(`db:configure`, `db:types`, `check:secrets`), Vitest + Testing Library, Playwright config, README.

**Migrations.** None yet (folder created).

**Security.** `.env*` ignored except `.env.example`; secret scan fails on committed Supabase secret
keys, service_role JWTs, Google client secrets, private keys, or any `src/` reference to
server-only key names. Security headers set in `next.config.ts`.

**Tests / checks.** `npm run test` 1/1 pass, `typecheck` clean, `lint` clean, `check:secrets` pass,
`npm run build` succeeds.

**Known limitations.** This PC's Application Control blocks unsigned native add-ons, so Vitest is
pinned to v3 with WASM rollup (decision 001).

**Next.** Milestone 1 - schools, auth, roles, RLS.
