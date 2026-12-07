import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  plainCoachingText,
  plainLessonTitle,
  practiceReviewHref,
} from "../lib/coach/plain-language.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("beginner summary preserves every count and distinguishes uncertain moves", () => {
  assert.equal(
    plainCoachingText(
      "Reviewed 93 post-opening actions: 91 proven good, 2 proven mistakes, 0 unresolved. 96% of safe squares cleared.",
    ),
    "Reviewed 93 moves after the opening click: 91 confirmed good moves, 2 confirmed mistakes, and 0 moves the coach could not judge. 96% of safe squares cleared.",
  );
  assert.match(
    plainCoachingText(
      "Reviewed 4 post-opening actions: 1 proven good, 1 proven mistakes, 2 unresolved. 25% of safe squares cleared.",
    ),
    /2 moves the coach could not judge/,
  );
});

test("plain wording retains coordinates and never turns uncertainty into proof", () => {
  assert.equal(
    plainCoachingText(
      "The flag at row 7, column 11 was supported by a visible-board deduction.",
    ),
    "The numbers you could see showed that your flag at row 7, column 11 was correct.",
  );
  assert.equal(
    plainCoachingText(
      "The action at row 15, column 9 opened a square that the visible board had already proven was mined.",
    ),
    "Your move at row 15, column 9 opened a square that the numbers had already shown contained a mine.",
  );
  assert.equal(
    plainCoachingText("No proven-safe alternative found."),
    "No proven-safe alternative found.",
  );
  assert.match(
    plainCoachingText(
      "Only facts derivable from the board visible before each move are used for coaching. No proof means insufficient evidence, not proof that a guess was unavoidable. Results are from this one completed game, not a long-term player profile.",
    ),
    /does not mean a guess was unavoidable/,
  );
  assert.equal(
    plainLessonTitle("Supported chord"),
    "Safely opened surrounding squares (chord)",
  );
  assert.equal(plainLessonTitle("Unnecessary guess"), "Unnecessary guess");
});

test("review links identify the exact recording and encode IDs", () => {
  assert.equal(
    practiceReviewHref("local-id", "saved-id"),
    "/coaching?source=practice&gameId=saved-id",
  );
  assert.equal(
    practiceReviewHref("a&b", null),
    "/coaching?source=practice&reviewId=a%26b",
  );
  assert.equal(practiceReviewHref(null, "a/b"), "/coaching?source=practice&gameId=a%2Fb");
  assert.equal(practiceReviewHref(null, null), null);
});

test("review entry is gated to finished Practice and reuses the existing recording receipt", () => {
  const board = read("components/play/minesweeper-board.tsx");
  assert.match(
    board,
    /gameOver && !isCompetition && resultSummary && \(\s*<PracticeReviewAction/,
  );
  assert.match(board, /reviewId=\{resultSummary\.reviewId\}/);
  assert.match(board, /saveResult=\{resultSummary\.xpSave\}/);
  const action = read("components/play/practice-review-action.tsx");
  assert.match(action, /saved\.promise === saveResult/);
  assert.match(action, /if \(current && id\)/);
  assert.match(action, /Review This Game/);
  assert.match(action, /href="\/coaching"/);
  assert.doesNotMatch(action, /fetch\(|localStorage|sessionStorage/);
});

test("plain copy is presentation-only and guide retains pattern conditions", () => {
  const report = read("components/coach/coach-report-view.tsx");
  assert.match(
    report,
    /report\.source === "rules" \? plainCoachingText\(value\) : value/,
  );
  assert.match(report, /copy\(report\.summary\)/);
  assert.match(report, /copy\(mistake\.why\)/);
  const overview = read("components/coach/review-overview.tsx");
  assert.match(overview, /plainLessonTitle\(strength\.category\)/);
  assert.match(overview, /plainLessonTitle\(focus\.category\)/);
  const guide = read("components/play/coach-preview.tsx");
  assert.match(guide, /Example only/);
  assert.match(guide, /only\s+places\s+where\s+the\s+numbers\s+can\s+have\s+mines/);
  assert.match(guide, /Review This Game/);
});
