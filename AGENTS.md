<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project rules

* The product spec is the Club Compass Codex Master Build Prompt v3. `docs/architecture.md` is the
  architecture package derived from it; `docs/decisions/` records choices the spec left open.
* Work milestone by milestone. At the end of each one run `npm run check`, `npm run db:test`,
  `npm run build` and `npm run test:e2e`, and write a report in `docs/milestones/`.
* Authorization lives in the database (RLS + trigger guards). UI checks are only for friendly UX.
* Never import or reference the Supabase secret/service-role key from `src/`.
