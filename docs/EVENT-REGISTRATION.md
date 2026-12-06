# EmergEx registration foundation

The administrator-only `/admin/event` route manages registration for EmergEx 2026.
The event starts closed. Registration requires a first name, one last initial and
consent to display the participant's name and score on the event leaderboard.
Email is optional and used only for contacting winners. The administrator must
operate the form until a separately authenticated booth session is implemented.

The event, participant and contact tables are separate from account, Practice and
Ranked data. RLS is enabled with no browser access policies. Public, anon and
authenticated privileges are revoked; the server service role receives only the
required table/function privileges. Every server action checks the current
administrator with Auth before accessing the database. The registration function
uses invoker rights, locks the event row, and saves participant and optional email
in one transaction. Duplicate form submission IDs do not create extra rows.
Different people can legitimately have identical display names.

Contact details are not read or displayed by this batch. They must be deleted after
prizes are distributed; the contact-management and deletion workflow is still to
be implemented. Three attempts is a configured event rule, not yet enforced by a
gameplay engine. There is no public event leaderboard, score submission or booth
session yet. Do not let visitors use an administrator's signed-in browser.

## Verification before deployment

- Verify migration on a local test database first, including RLS and grants.
- Guest and ordinary account: `/admin/event` is denied.
- Admin: registration starts closed, opening/closing works, valid entries appear.
- Missing consent, malformed name or email: no participant saved.
- Optional email is not shown in the registration list.
- Test duplicate submissions, and closed-event rejection at the database.
- Verify anon/authenticated roles cannot read or write event tables or execute RPC.
- Verify no existing player statistics or Ranked results changed.
- Review all files, run formatting, typecheck, automated tests and production build.

Do not push migrations to the hosted project until reviewed. The existing staging
project serves the live site; test with fictitious records only.
