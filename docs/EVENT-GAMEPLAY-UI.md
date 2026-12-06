# EmergEx gameplay interface (30C.2)

The administrator can select a registered participant and explicitly start a game.
The page loads the latest saved attempt without reserving a new one. Each start
and move independently checks the administrator using the Auth server, validates
inputs and scopes the attempt to the selected EmergEx participant. The server
returns only the visible board projection and event-specific best clear.
Concurrent starts for the same slot use a deterministic request UUID. Stale
moves return the current state. A failed or uncertain request requires a refresh;
there is no automatic start or move retry in the UI.

The display timer estimates elapsed time from the server's start timestamp and
the browser clock. The stored database duration is authoritative. The clock does
not pause when refreshing. Defeats do not show the mine layout, because the engine
currently does not return it. Keyboard users can tab to cells and activate them;
flag mode provides a non-mouse alternative to right-click. There is no XP, Elo,
coaching, pause, or personal history integration.

This is a staff-only screen, not the restricted booth session. Do not give a
visitor access to the administrator browser. Random board fairness, network
latency, leaderboard and participant management remain separate work. Rapid
clicks while a request is pending are ignored rather than queued. Measure the
responsiveness on the actual booth network before deployment.

Manual checks: access control, participant selection, explicit start, first
reveal, right-click and flag mode, chording, refresh recovery, defeat, victory,
abandon confirmation, three-attempt limit, closed-event behaviour, best clear,
and Practice/Ranked regression. Test with fictitious participants only.
