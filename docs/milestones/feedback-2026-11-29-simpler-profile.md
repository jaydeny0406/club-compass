# Feedback round 2026-11-29: simpler staff profile

Changes requested by the product owner, all implemented (see decision 008):

1. Only name, type, main category, summary and a schedule are required to publish.
2. Sections reordered and cut to six: Name and type, What it is, Time commitment and meeting
   schedule, Events, Leaders and contact, Joining (then Review and publish). Costs/practical
   details removed.
3. Everything auto-saves: the "Save draft" button is gone; meeting times and events save on their
   own once complete ("Done" closes them).
4. Removed "Main goals or outcomes" and "What kind of student might enjoy this?";
   "Overall, this activity is…" is now multi-select.
5. Removed travel required, overnight travel, "commitment changes by season" and busiest periods.
6. Home page button now says "Sign in".

Migration: `20261129100000_simplify_profile.sql` (drops the removed columns, adds `natures`,
relaxes publish requirements). Tests updated; see the commit for results.
