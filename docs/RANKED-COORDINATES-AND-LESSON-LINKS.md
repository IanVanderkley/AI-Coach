# Shared coordinates and direct lesson links (Batch 29D.2)

Practice and Ranked use the same browser-local coordinate preference, retaining the original Practice storage key. The preference is off by default, and the coordinate labels do not change gameplay or send moves. The ordinary Ranked board and completed read-only review use the same one-based labels. Competition does not read or write the preference or display the controls.

The Practice post-game report receives the existing recording handoff ID and account save promise. For checkpointed built-in rule reports, the key moment and each detailed mistake link to that exact recording and its raw action number. Provider text and legacy reports remain non-interactive. When neither identifier is available, the report remains readable without misleading links. The Coaching loader validates the requested action against the completed replay before opening the existing focused workspace; invalid or unavailable moves do not select a different move as if it were requested. No additional recording write or AI request is needed.

## Local acceptance

- Toggle coordinates in Practice and Ranked, refresh and switch modes. Check row and column alignment in active and completed Ranked, mobile scrolling, queued move feedback, reveal, flag and chord. Check the timer continues normally and result review markers remain intact.
- Complete guest and authenticated Practice games; click the key moment and individual mistake descriptions below the board. Verify the exact recording, raw action (the replay display excludes the opening), selected square, focus and scroll. Test while saving and after saving. Complete a second recording; old links must not point to the previous game.
- Verify invalid, duplicate and out-of-range focusMove parameters do not select an invalid move. A plain Coaching visit still only loads history. The competition station remains unchanged.

No dependencies, schema, scoring, server move validation or AI changes.
