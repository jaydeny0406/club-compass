# Milestone 4 - Student Explore directory

**Implemented.**
* `/s/[school]/explore`:
  * color-coded category buttons with counts
  * keyword search, debounced
  * sort menu
  * a filter panel: a sidebar on Chromebook/desktop, a "Filters" button on phones
  * result count, empty state with "Clear filters"
  * activity cards: name, type, category color and label, summary, typical time, meeting summary,
    beginner-friendly badge, join status, Save, Compare.
* All filter, search and sort logic is pure and unit tested: `src/lib/activities/directory.ts`
  (decision 009). State is kept in the URL; the form re-syncs if the URL changes elsewhere.
* Detail pages (built in Milestone 2/3) gained Save and Compare.

**Migrations.** None (reads published data through existing RLS).

**Tests.**
* Vitest `directory.test.ts`:
  * NNHS time-of-day boundaries, hours buckets, query parsing
  * search normalization
  * filter AND/OR combination, availability, seasons
  * all four sorts, next join deadline.
* Playwright `explore.spec.ts`:
  * category, search, day and time filters, clear filters, sorting
  * cards show no blank or "null" values.
* Playwright `mobile.spec.ts`: phone filter panel, no horizontal page scroll.

**Known limitations.** Typo-tolerant search is deferred (allowed by the spec for M3/M4). Filtering
runs on the server over the school's published activities. That's fine for a school's hundreds of
activities; revisit if a school has thousands.

**Next.** Milestone 6 - personal weekly calendar and conflict detection.
