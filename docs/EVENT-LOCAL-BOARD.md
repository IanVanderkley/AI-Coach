# EmergEx local board foundation (30C.3A)

The existing MinesweeperBoard now accepts an optional competition configuration. Normal Practice callers omit it. The same board generation, reveal, flag, chord and keyboard controls are used in both modes.

Competition is limited to 9 × 9 with 10 mines. Its monotonic browser clock starts on the first reveal, is never paused, and stops at the final accepted move. The result contains an outcome and integer milliseconds; displayed centiseconds are truncated. The board does not send requests or write Practice recovery, personal bests, XP, history or coaching handoffs in competition mode. Practice-specific dialogs, guide and restart controls are hidden.

This is a foundation, not a runnable event route. The parent must mount one board per reserved attempt (using the attempt ID as its React key), own abandon and result submission, and never change modes or settings on an existing mount. A result is a supervised local report, not an online verified score. Reservation, interrupted-attempt policy, persistence, leaderboard and booth access are subsequent work. No database changes are made here.

Validate normal Practice recovery, pause, results and personal bests, and exercise the competition configuration through its eventual parent in 30C.3C. Static source-contract tests supplement but do not replace runtime regression testing.
