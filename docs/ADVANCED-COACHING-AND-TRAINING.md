# Advanced coaching and training (Batch 29F)

Completed Practice and Ranked replay now offer a move-level risk assessment for reveal and chord actions. The explicit analysis action reuses the existing advanced snapshot solver; it is never run on every move automatically. Complete compatible-layout counts can establish whether any covered square is guaranteed safe, including a safe square that must first be unflagged. Incomplete search only reports supported rule deductions; it cannot establish an unavoidable guess. Individual chord square risks are not joint chord risk. Model odds assume uniform compatible layouts, not a claim about the generator. Grades and historical decisions are unchanged.

Guided local questions are available for any selected replay move/square, the current visual or overlap deduction phase, and every full proof step. Answers are drawn from existing evidence and teaching text, with no provider request, persistence or free-form AI claims. The existing separate Ask your coach conversation remains available. Opening analysis is explicitly post-opening; risk analysis is restricted to later reveal/chord actions.

Personalized exercises can retry a limited full-board exact enumeration using the existing reduced solver. No answer is accepted without complete compatible-layout counts and consistency checks. Proven-mine chord mistakes can produce a classification exercise for an exactly proven unflagged neighboring mine. Existing uncertain-chord safeguards remain unchanged. Search and catalog caps remain four candidate moves and three exercises, with at most one extra bounded solver pass per candidate. If no supported exercise is produced, the player can open general verified starter exercises in the same panel; these are not misrepresented as personalized positions.

## Acceptance

- Review safe, risky, and known-mine actions; inspect a board with no proven-safe reveal and a limited search. Check flagged-safe squares and individual chord risks. Verify no automatic or external analysis requests.
- Select different moves, squares, visual phases and proof steps; verify guided questions reference the displayed evidence and reset appropriately. Test both Practice and Ranked, opening and unresolved moves, and keyboard navigation.
- Try personalized training for direct reveal, incorrect flag and proven-mine chord mistakes. Verify full-board geometry, verified answers, bounded retries, and starter fallback. No hidden layout, provider or competitive write is added.
- Confirm score, recording IDs, existing conversation, replay controls, Practice and Ranked gameplay, and EmergEx remain unchanged.
