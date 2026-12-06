# Administrator foundation

The application recognizes the exact protected Supabase app_metadata value
mindsweeper_role = administrator. Names, emails and user_metadata are not
authorization credentials. The administrator page checks the current user with
Supabase Auth on every server request; UI links are convenience only.

Ranked start uses a fresh getUser check, and all five gameplay endpoints reject
known administrator accounts before privileged database access. Existing opt-in
claims authentication for Ranked recovery and moves is preserved. Claims may
be stale until refreshed: only promote accounts with no active Ranked matches,
revoke old sessions and require a new sign-in before granting new roles.
Do not promote active competitors. For future arbitrary role changes, add
an authoritative database-side check to the match RPCs before enabling that
workflow. No new database tables, public permissions or services are introduced.

No event gameplay, participant data, prizes or public leaderboard are included
in this foundation. The booth station must eventually use an isolated limited
session, not an administrator session.

## Manual verification

- Guest and ordinary user: /admin returns not found, no Admin navigation.
- Administrator: sign out and sign back in, Admin appears and /admin opens.
- Administrator: /ranked redirects to /admin; authenticated same-origin Ranked
  match creation and recovery requests return 403.
- Ordinary user: existing Practice, Ranked and leaderboard behavior unchanged.
- Run the full test suite, formatting, typecheck and production build.
- The local Supabase account needs its own protected role marker; the hosted
  staging role does not automatically exist in a local database.
