# EmergEx event engine (30C.1)

This migration establishes private, database-controlled Beginner games. The board
uses indices 0–80, ten mines, first-reveal safety including adjacent cells, flood
reveal, flags (maximum ten), chording, and a win when all 71 safe cells are revealed.
Boards are random, not guaranteed guess-free or equal in difficulty. No Practice,
Ranked, XP or Elo data is written.

A start reserves one of three attempts. Refresh/recovery returns an active attempt;
abandoning consumes it. A retry using the original accepted attempt ID returns that
attempt, including after completion. A caller must not automatically retry a fresh
start after another active attempt finishes. The event row lock serializes starts
and registration changes. Closing registration blocks new attempts but existing
attempts may finish. Moves lock the attempt row and require its observed revision;
stale or terminal moves return the current visible state without a second mutation.
The database clock starts at the first successful reveal. Only wins get a duration.
The visible projection includes revealed counts and flags, never the hidden mine
array, including after a loss. A loss-review projection is not implemented yet.

RLS is enabled and browser roles have no table or RPC privileges. Only the server
service role can use these functions. Future HTTP handlers MUST authenticate and
authorize each request before invoking them, and MUST scope attempts to the booth's
assigned participant. Do not expose arbitrary RPC parameters through a public proxy.
There is no event gameplay UI or booth session in this batch. Do not deploy this
migration to hosted staging until the SQL integration tests and source review pass.

Run the full Node suite and apply the migration to the local database. Execute
`tests/sql/event-gameplay-check.sql` in local Studio as postgres. The script switches
to service_role within a transaction and rolls back all changes. Static Node tests
check migration contracts; they are not substitutes for PostgreSQL integration tests.
