# Batch 29 final integration (29I)

This patch consolidates safe-alternative lists (the selected action's safety and individual exact risks remain visible). A separate lowest-risk suggestion is shown when its exact mine count is nonzero. Existing advanced square analysis remains available. Local question and move-risk disclosures share the existing chevrons. Profile avatars, banners and accents have labelled graphical selection buttons; titles and featured progression retain native selects. The account-level feature no longer repeats the level badge. Feedback triage labels are readable while stored enum values and permissions stay unchanged.

## Release gates

- Run formatting, typecheck, the full test suite, production build and diff check. Run `tests/sql/feedback-check.sql` against local PostgreSQL with an existing test account; confirm rollback and no skipped account test.
- Verify Practice and Ranked reviews, safe and risky moves, locked profile cosmetics, persistence, account switching, feedback permissions, and existing EmergEx registration, gameplay and leaderboard.
- Confirm hosted project identity, migration history and a dry run before applying the already committed feedback migration. Do not reset the hosted database. Do not apply the rollback SQL test to hosted data.
- Inspect staging branch and deployment targets before promoting. Verify the actual domain aliases; the staging branch may serve the public domain. Use an explicitly approved release window. Smoke test staging and production separately. Avoid real competition or player data mutations during checks.
- No additional database migration, dependency or paid AI request is introduced by 29I. The existing feedback migration is additive; if rolling back frontend code, leave the private tables in place pending a separately reviewed cleanup decision.
