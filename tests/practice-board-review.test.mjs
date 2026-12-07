import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  practiceReviewKind,
  practiceReviewLabels,
} from "../lib/practice/board-review.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("active, ready and supervised competition boards never disclose correctness", () => {
  for (const status of ["ready", "playing", "won", "lost"]) {
    for (const mine of [false, true]) {
      for (const flagged of [false, true]) {
        for (const hit of [false, true]) {
          assert.equal(practiceReviewKind(status, true, { mine, flagged }, hit), null);
          if (status === "ready" || status === "playing") {
            assert.equal(practiceReviewKind(status, false, { mine, flagged }, hit), null);
          }
        }
      }
    }
  }
});

test("terminal Practice flags and mines have distinct labels and review kinds", () => {
  for (const status of ["won", "lost"]) {
    assert.equal(
      practiceReviewKind(status, false, { mine: true, flagged: true }, false),
      "correct-flag",
    );
    assert.equal(
      practiceReviewKind(status, false, { mine: false, flagged: true }, false),
      "wrong-flag",
    );
    assert.equal(
      practiceReviewKind(status, false, { mine: true, flagged: false }, false),
      "mine",
    );
    assert.equal(
      practiceReviewKind(status, false, { mine: false, flagged: false }, false),
      null,
    );
  }
  assert.equal(
    practiceReviewKind("lost", false, { mine: true, flagged: false }, true),
    "hit",
  );
  assert.equal(
    practiceReviewKind("won", false, { mine: true, flagged: false }, true),
    "mine",
  );
  assert.equal(new Set(Object.values(practiceReviewLabels)).size, 4);
});

test("Practice review is presentation-only and uses a terminal, noncompetition legend", () => {
  const board = read("components/play/minesweeper-board.tsx");
  assert.match(
    board,
    /practiceReviewKind\(\s*status,\s*isCompetition,\s*cell,\s*isExploded\s*,?\s*\)/,
  );
  assert.match(board, /data-practice-review-kind=\{reviewKind \?\? undefined\}/);
  assert.match(board, /gameOver && !isCompetition && <BoardReviewLegend/);
  assert.match(board, /practiceReviewLabels\[reviewKind\]/);
  assert.match(board, /<Check className="practice-review-mark"/);
  assert.match(board, /<X className="practice-review-mark"/);
});

test("Ranked and Practice legends share symbols without changing Ranked review source", () => {
  const ranked = read("components/ranked/ranked-review-cell.tsx");
  assert.match(ranked, /reviewRankedCell\(review, index, flagged\)/);
  assert.match(ranked, /<BoardReviewLegend showUnopened/);
  const legend = read("components/play/board-review-legend.tsx");
  for (const kind of ["correct-flag", "wrong-flag", "hit", "mine", "unopened"]) {
    assert.ok(legend.includes(`data-review-kind="${kind}"`));
  }
  assert.match(legend, /<Check/);
  assert.match(legend, /<X/);
  assert.match(legend, /<TriggeredMineIcon/);
  assert.match(legend, /<circle cx="9" cy="15" r="6"/);
  assert.match(ranked, /<TriggeredMineIcon/);
  const practice = read("components/play/minesweeper-board.tsx");
  assert.match(practice, /<TriggeredMineIcon/);
  for (const source of [legend, ranked, practice]) assert.doesNotMatch(source, /<Zap\b/);
  assert.match(legend, /<Bomb/);
  const css = read("styles/ranked-board-review.css");
  assert.match(css, /data-practice-review-kind="wrong-flag"/);
  assert.match(css, /data-review-kind="wrong-flag"/);
});
