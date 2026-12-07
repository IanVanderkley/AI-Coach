import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  completedCompetitionMs,
  formatCompetitionTime,
} from "../lib/events/local-competition-clock.ts";

const board = readFileSync(
  new URL("../components/play/minesweeper-board.tsx", import.meta.url),
  "utf8",
);
const stats = readFileSync(
  new URL("../components/play/game-stats.tsx", import.meta.url),
  "utf8",
);

test("competition clock retains milliseconds and truncates display centiseconds", () => {
  assert.equal(completedCompetitionMs(62349.99), 62349);
  assert.equal(formatCompetitionTime(62349), "01:02.34");
  assert.equal(formatCompetitionTime(0), "00:00.00");
  for (const value of [null, undefined, -1, NaN, Infinity, Number.MAX_VALUE, "123"]) {
    assert.throws(() => completedCompetitionMs(value));
  }
});

test("competition completion exits before Practice side effects (source contract)", () => {
  const start = board.indexOf(
    "if (competition) {",
    board.indexOf("reportedRef.current = true;"),
  );
  const end = board.indexOf("// The terminal action", start);
  assert.ok(start >= 0 && end > start);
  const block = board.slice(start, end);
  assert.match(block, /competition\.onComplete/);
  assert.match(block, /return;/);
  assert.doesNotMatch(
    block,
    /recordPracticeBest|savePracticeReviewHandoff|onGameComplete/,
  );
});

test("competition disables Practice recovery, pause and unrestricted restart (source contract)", () => {
  assert.match(board, /if \(isCompetition \|\| !recoveryActiveRef\.current\) return;/);
  assert.match(board, /if \(isCompetition \|\| gameOver \|\| !clockStarted\) return;/);
  assert.match(
    board,
    /const newGame = useCallback\(\(\) => \{\s*if \(isCompetition\) return;/,
  );
  assert.match(board, /if \(isCompetition \|\| !pendingRecovery\) return;/);
  assert.match(board, /if \(isCompetition\) return;\s*const flush/);
});

test("competition starts the monotonic clock on first reveal, Practice remains default (source contract)", () => {
  assert.match(board, /!isCompetition \|\| action === "reveal"/);
  assert.match(board, /isCompetition \? performance\.now\(\) : Date\.now\(\)/);
  assert.match(stats, /mode = "practice"/);
});
