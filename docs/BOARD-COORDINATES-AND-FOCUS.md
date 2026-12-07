# Board coordinates and focused replay (Batch 29D.1)

Optional one-based row and column numbers are available on the ordinary Practice board. They are off by default and the browser remembers the choice when local storage is available. The toggle and labels are not exposed in supervised competition. The coordinates are decorative, and existing keyboard navigation and accessible cell labels remain unchanged. Coordinates move with the scrolling grid rather than overlaying the playable cells.

Completed Practice and Ranked coaching share the existing verified replay. Selecting a key lesson, suggested lesson, strength, or detailed lesson title uses the existing raw move navigation, clears an older inspected square and enables the focus area. Focus dims unrelated squares within the board rather than hiding them. The inspected square and its clipped five-by-five neighborhood, recorded move, displayed supporting clues, teaching targets and suggested reveal remain bright. The player may inspect another square or turn focus off. Starting playback turns focus off. Existing before/after/compare and proof settings remain in effect.

This patch does not change gameplay, scoring, evidence generation, storage of recordings, APIs, dependencies or migrations. Active Ranked coordinates and direct links from the Play-page post-game report are separate follow-up work.

## Local acceptance

- Toggle Practice coordinates in Beginner, Intermediate and Expert at wide and narrow sizes. Check the first and last row/column, no overlapping tiles, horizontal scrolling, keyboard navigation, reveal, flag, chord, pause and restart. Change difficulty and refresh to verify the preference persists.
- Complete a Practice game and open coaching. Select a strength, suggested lesson, key lesson and detailed lesson. Check the chosen move and square match the lesson even after inspecting another square first.
- Inspect a corner or edge square, then a middle square. Check the focused area, remote supporting clues, suggested reveal and ability to select a dimmed square. Check before/after/compare, disabling focus and starting playback. On narrow screens the selected square should scroll into view within its board.
- Repeat in completed Ranked coaching. Active Ranked and supervised EmergEx boards remain unchanged. Verify no change to attempt submission or review scores.
