# Coaching language and discoverability (Batch 29C)

Player feedback identified that the Practice guide and the post-game summary were harder to understand than the full analysis. The general example and Practice tip now use plain language and continue to identify their content as general, not live hints. The 1–2–1 pattern still depends on the same three-square condition.

A prominent review action appears immediately below completed ordinary Practice boards. It uses the existing same-tab review handoff until a saved account recording ID is available, then prefers that ID. It associates the save result with the originating promise, ignores late results after unmount or a changed promise, and offers the Coaching library if neither identifier is available. Existing result-dialog actions remain unchanged. No additional save, network request, or recording storage is introduced by the action.

The report view simplifies known built-in rule-coach sentences without mutating the report or changing provider text, scores, proof data, move references, or stored records. The shared Practice/Ranked review overview uses beginner-friendly lesson labels. The deeper replay and proof panels retain their detailed mathematical language; step-specific explanations, coordinates and analysis layout remain for later batches. An uncertain move is not automatically a mistake or an unavoidable guess.

## Local acceptance

- Complete a guest Practice game, dismiss the results dialog, and use Review This Game. Confirm the replay is the just-finished recording.
- Repeat while signed in; confirm the link uses the saved game when available and the correct handoff while saving. Simulate save failure and confirm the available same-tab review still works.
- Complete another game and confirm the review action does not navigate to the previous recording. Start a new game and verify the action disappears.
- Read the general tip, example pattern, completed report and full review overview. Check that move numbers, counts, scores, and uncertainty match the detailed evidence. Confirm advanced proof detail remains available.
- Inspect narrow and wide viewports, keyboard focus, ordinary Ranked review and the supervised competition station. The new action never appears in EmergEx or active gameplay.

No database, dependency, paid AI, scoring, or gameplay engine changes are included.
