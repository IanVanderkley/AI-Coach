import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  practiceReviewMoveHref,
  parsePracticeFocusMove,
} from "../lib/coach/plain-language.ts";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compact = (source) => source.replace(/\s+/g, "").replace(/,([)}\]])/g, "$1");

test("direct lesson URLs preserve the exact account or handoff recording and raw move", () => {
  assert.equal(
    practiceReviewMoveHref("local", "a&b", 94),
    "/coaching?source=practice&gameId=a%26b&focusMove=94",
  );
  assert.equal(
    practiceReviewMoveHref("a/b", null, 43),
    "/coaching?source=practice&reviewId=a%2Fb&focusMove=43",
  );
  assert.equal(practiceReviewMoveHref(null, null, 43), null);
  for (const move of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
    assert.equal(practiceReviewMoveHref("local", null, move), null);
});

test("focus query parsing refuses invalid or duplicate values and other modes", () => {
  assert.equal(
    parsePracticeFocusMove(new URLSearchParams("source=practice&focusMove=94")),
    94,
  );
  for (const query of [
    "source=ranked&focusMove=94",
    "focusMove=94",
    "source=practice&focusMove=0",
    "source=practice&focusMove=-1",
    "source=practice&focusMove=1.5",
    "source=practice&focusMove=1e2",
    "source=practice&focusMove=2&focusMove=3",
    "source=practice&focusMove=9007199254740992",
  ])
    assert.equal(parsePracticeFocusMove(new URLSearchParams(query)), null);
});

test("both ordinary boards use the same coordinate preference while competition is excluded", () => {
  const practice = compact(read("components/play/minesweeper-board.tsx"));
  const ranked = compact(read("app/ranked/page.tsx"));
  const review = compact(read("components/ranked/ranked-review-cell.tsx"));
  const hook = compact(read("lib/settings/board-coordinates.ts"));
  assert.ok(practice.includes("useBoardCoordinates(!isCompetition)"));
  assert.ok(ranked.includes("useBoardCoordinates()"));
  assert.ok(ranked.includes('data-coordinates={showCoordinates?"true":undefined}'));
  assert.ok(ranked.includes("gridRow:row+2,gridColumn:column+2"));
  assert.ok(ranked.includes("showCoordinates={showCoordinates}"));
  assert.ok(review.includes("gridRow:row+1,gridColumn:column+1"));
  assert.ok(hook.includes('constKEY="ai-coach.practice-coordinates.v1";'));
  assert.ok(hook.includes("if(!allowed)return;"));
});

test("the same completed recording and save promise reach the report, with no AI-derived move links", () => {
  const board = compact(read("components/play/minesweeper-board.tsx"));
  const home = compact(read("app/page.tsx"));
  const report = compact(read("components/coach/game-coach-report.tsx"));
  const view = compact(read("components/coach/coach-report-view.tsx"));
  assert.ok(board.includes("onGameComplete?.(session,reviewId)"));
  assert.ok(home.includes("setLastGame({session,reviewId,saveResult})"));
  assert.ok(report.includes("saved?.promise===saveResult?saved.id:null"));
  assert.ok(report.includes("reviewMoveHref={hasMoveCheckpoints(session)?"));
  assert.ok(view.includes('report.source==="rules"?reviewMoveHref?.(moveNumber):null'));
  assert.ok(
    view.includes(
      "reviewLink(report.keyMoment.moveNumber,copy(report.keyMoment.description))",
    ),
  );
  assert.ok(view.includes("reviewLink(mistake.moveNumber,copy(mistake.why))"));
});

test("deep links select only a move in the verified completed recording", () => {
  const consoleSource = compact(read("components/coach/coach-console.tsx"));
  assert.ok(consoleSource.includes("parsePracticeFocusMove(params)"));
  assert.ok(
    consoleSource.includes(
      "openGame(`handoff-${reviewId}`,handoff,focusMove??undefined)",
    ),
  );
  assert.ok(consoleSource.includes("openGame(gameId,undefined,focusMove??undefined)"));
  assert.ok(
    consoleSource.includes(
      "analysis.reviewed.some((frame)=>frame.actionNumber===focusMove)",
    ),
  );
  assert.ok(consoleSource.includes('url.searchParams.delete("focusMove")'));
  assert.ok(
    consoleSource.includes(
      "setReplayFocus({moveNumber:focusMove,request:1});replayScrollRequested.current=true;setReplayExpanded(true);",
    ),
  );
});
