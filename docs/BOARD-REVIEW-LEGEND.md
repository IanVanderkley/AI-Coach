# Completed board clarity (Batch 29B)

Player feedback identified that Practice flags and mine colours did not clearly communicate whether a flag was correct or which mine ended the game. The finished Practice board now distinguishes correct flags (green flag/check), incorrect flags (amber flag/cross), the triggering mine (red mine with a static fuse burst), and unflagged mines (light mine icon). Both victories and losses show the completed-board legend. On victories, unflagged mines are displayed in the review without altering the actual game state.

Ranked retains its existing server-provided terminal review data and previously covered safe-square indicator, with matching colours and symbols. The shared legend explains each indicator. Existing move validation, scoring, history and replay data are unchanged. Practice correctness is never classified for a ready or active game, paused game (which retains its active status), or a supervised EmergEx attempt, including its terminal state. The competition keeps its original presentation.

## Local acceptance

- Practice: verify that all active flags still look identical. Pause and resume without disclosing correctness.
- Lose by directly revealing a mine and by chording after an incorrect flag. Check green check flags, amber cross flags, triggering mine and other mines against the legend.
- Win with at least one unflagged mine. Check that it is displayed only after completion. Start a new game and verify that the legend and terminal indicators disappear.
- Check screen reader labels, Expert board scrolling and narrow viewport legibility. Verify the result dialog can still be dismissed and reopened.
- Ranked: inspect an authenticated completed loss and victory, verify the server review legend, and check that active gameplay remains unchanged. If terminal review is unavailable, the existing fallback still applies.
- EmergEx: confirm that active and finished supervised boards remain unchanged, including attempt submission and leaderboard updates.

No database migration, dependency or API change is needed. Coaching replay visualizations are a separate surface and are not modified by this patch.
