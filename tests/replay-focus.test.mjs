import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { isReplayFocusCell } from "../lib/coach/replay-focus.ts";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compact = (source) => source.replace(/\s+/g, "").replace(/,([)}\]])/g, "$1");

test("focus area is a clipped five by five neighborhood on rectangular boards", () => {
  for (const [rows, cols] of [
    [9, 9],
    [16, 16],
    [16, 30],
  ]) {
    const count = rows * cols;
    const center = 4 * cols + 4;
    const visible = Array.from({ length: count }, (_, index) => index).filter((index) =>
      isReplayFocusCell(index, center, cols, count),
    );
    assert.equal(visible.length, 25);
    assert.equal(isReplayFocusCell(cols - 1, 0, cols, count), false);
    assert.equal(
      Array.from({ length: count }, (_, index) => index).filter((index) =>
        isReplayFocusCell(index, 0, cols, count),
      ).length,
      9,
    );
  }
});

test("focus retains remote selected moves, supporting clues and targets", () => {
  const important = [80];
  const clues = new Set([79]);
  const targets = new Set([78]);
  for (const index of [78, 79, 80])
    assert.equal(isReplayFocusCell(index, 0, 9, 81, important, clues, targets), true);
  assert.equal(isReplayFocusCell(77, 0, 9, 81, important, clues, targets), false);
  assert.equal(isReplayFocusCell(77, -1, 9, 81), true);
  assert.equal(isReplayFocusCell(77, 0, 0, 81), true);
});

test("Practice coordinates are presentation-only and excluded from competition", () => {
  const board = compact(read("components/play/minesweeper-board.tsx"));
  assert.ok(board.includes("constshowCoordinates=!isCompetition&&coordinatesEnabled;"));
  assert.ok(board.includes('data-coordinates={showCoordinates?"true":undefined}'));
  assert.ok(board.includes("gridRow:row+2,gridColumn:col+2"));
  assert.ok(board.includes("data-paused={paused&&!gameOver}"));
  assert.ok(board.includes("cellRefs.current[row*columns+col]=element;"));
  assert.ok(board.includes('aria-hidden="true"style={{gridRow:1,gridColumn:col+2}}'));
});

test("lesson selections reuse the existing replay move and clear old inspections", () => {
  const replay = compact(read("components/coach/verified-replay-panel.tsx"));
  assert.ok(
    replay.includes(
      "setCursor(focusMoveNumber-start-1);setInspection(null);setFocusArea(true);setPlaying(false);",
    ),
  );
  assert.ok(replay.includes("goTo(index);setInspection(null);setFocusArea(true);"));
  assert.equal((replay.match(/focusArea=\{focusArea\}/g) ?? []).length, 2);
  assert.ok(replay.includes("setFocusArea(false);setPlaying(true);"));
  const overview = compact(read("components/coach/review-overview.tsx"));
  assert.ok(overview.includes("onReviewMove(strength.moveNumber)"));
  assert.ok(overview.includes("onReviewMove(focus.moveNumber)"));
  const detailed = compact(read("components/coach/evidence-coach-panel.tsx"));
  assert.ok(detailed.includes("onReviewMove(moment.moveNumber)"));
});
