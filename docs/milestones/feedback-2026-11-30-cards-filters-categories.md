# Feedback round 2026-11-30: names, categories, cards and filters

Ten changes requested by the product owner, all implemented. Details and the reasoning are in
decision 010; the migration is `20261130200000_feedback_round.sql`.

1. **"My Plan" → "Saved Activities".** Nav, page title, Save buttons and Compare links. The page
   lives at `/s/[school]/saved`; `/my-plan` redirects there.
2. **Staff "My Activities" is grouped.** Drafts (amber) first, then Waiting for review (blue), then
   Published (green), with Inactive (gray) last when present. Each card has a colored band with the
   activity name; status badges use the same colors.
3. **New categories, no sports:** STEM, Visual / Performing / Musical Arts, Humanities, Business,
   Language / Culture, Recreation, Medical, Community Service / Leadership, Miscellaneous. Existing
   activities were moved to the closest new category.
4. **"Activity Format"** replaces "Type of activity": Club, Academic Team, Competition Team,
   Performing Arts, Publication / Media, Service Organization, Student Government, Recreation,
   Other. (Other was kept by request; Sport and Honor Society were removed.)
5. **Cards have a color-coded header** in the main category's color, with the category name and
   the activity name in large white type.
6. **"Required to publish" is a bold tag** (dark orange, white text, star icon).
7. **Removed questions:** short name, full description, what students do, lightest-week hours,
   work outside meetings, evening commitment, joining after the year begins, grades, other
   requirements, course requirements, step-by-step joining, how to ask questions, sign-up window
   opens. Their columns were dropped. "Can I join?" is now worked out from "Can new students join at
   any time?", the sign-up deadline and tryout/audition/application dates (decision 003 updated).
8. **Teachers, coaches or sponsors and student leaders** each get their own box (name + optional
   title) with "+ Add another…" and "Remove", stored as a validated list instead of comma text.
9. **Explore filters collapse** and follow the agreed order: Activity format, Meets on, Time of
   day, Season, Individual or team, Experience needed, then Weekly time commitment, Can I join?,
   How to join, Other. Groups with an active filter start open and show a count.
10. **"Summary"** (was "One-sentence summary") is a text box limited to 200 words, with a live word
    counter; the database enforces the same limit.

Also fixed: the editor's step list cut off long step names on wide screens.

Demo data: the Track & Field activity was replaced by a "Drama Club" draft maintained by the local
`coach@naperville203.org` account ("Mr. Rivera"). Run `npm run db:reset` and then
`npm run db:seed-users` to load it.

## Verification

All checks were run on 2026-11-30 after `db:reset` and `db:seed-users`:

| Check | Result |
|---|---|
| `npm run check` (unit tests, typecheck, lint, secret scan) | 125 unit tests pass; typecheck, lint and secret scan clean |
| `npm run db:test` | 132 database tests pass (new file `06_feedback_round.sql`: categories, formats, 200-word summary, people lists) |
| `npm run build` | succeeds |
| `npm run test:e2e` | 27 browser tests pass (new: filter order and collapsing, colored card header, staff groups, sponsor/leader boxes, `/my-plan` redirect) |

The data move in the migration was also tested on the previous seed data (old categories and Sport
activities). Key Club's Service and Civics merged into one Community Service / Leadership category,
and Track & Field moved to format "Other" and category "Miscellaneous".
