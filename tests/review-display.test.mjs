import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { sameTeachingProof, practiceDisplayMove } from "../lib/coach/review-display.ts";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compact = (source) => source.replace(/\s+/g, "").replace(/,([)}\]])/g, "$1");

const board = [{ revealed: false, flagged: false, adjacentMines: null, exploded: false }];
const proof = {
  board,
  columns: 1,
  targets: [0],
  steps: [{ title: "Example", text: "proof", clues: [], dependencies: [] }],
};
test("only equivalent nonempty proofs from the same snapshot and target are consolidated", () => {
  assert.equal(
    sameTeachingProof(proof, { ...proof, steps: structuredClone(proof.steps) }),
    true,
  );
  assert.equal(sameTeachingProof(proof, { ...proof, board: [...board] }), false);
  assert.equal(sameTeachingProof(proof, { ...proof, columns: 2 }), false);
  assert.equal(sameTeachingProof(proof, { ...proof, targets: [1] }), false);
  assert.equal(
    sameTeachingProof(proof, {
      ...proof,
      steps: [{ ...proof.steps[0], text: "different" }],
    }),
    false,
  );
  assert.equal(
    sameTeachingProof({ ...proof, steps: [] }, { ...proof, steps: [] }),
    false,
  );
  assert.equal(sameTeachingProof(undefined, proof), false);
});
test("live Practice display numbers match the replay even with flags before opening", () => {
  const moves = [
    { action: "flag" },
    { action: "unflag" },
    { action: "reveal" },
    { action: "flag" },
    { action: "chord" },
  ];
  assert.equal(practiceDisplayMove(moves, 3), 0);
  assert.equal(practiceDisplayMove(moves, 4), 1);
  assert.equal(practiceDisplayMove(moves, 5), 2);
  assert.equal(practiceDisplayMove(moves, 2), 2);
  assert.equal(practiceDisplayMove(moves, 99), 99);
  assert.equal(practiceDisplayMove([], 1), 1);
});
test("replay keeps independent proofs and uses the configured expansion for the shared proof", () => {
  const replay = compact(read("components/coach/verified-replay-panel.tsx"));
  assert.ok(
    replay.includes("sameTeachingProof(squareAnalysis?.explanation,explanation)"),
  );
  assert.ok(replay.includes("expandProof={sharedProof&&proofOptions.expanded}"));
  assert.ok(replay.includes("!opening&&(sharedProof?"));
  assert.equal(
    (read("components/coach/verified-replay-panel.tsx").match(/<TeachingProof\b/g) ?? [])
      .length,
    1,
  );
  const square = compact(read("components/coach/square-analysis-panel.tsx"));
  assert.ok(square.includes("expanded={expandProof}"));
});
test("presentation numbers never replace raw deep-link identifiers", () => {
  const view = compact(read("components/coach/coach-report-view.tsx"));
  assert.ok(view.includes("displayedMove(report.keyMoment.moveNumber)"));
  assert.ok(view.includes("displayedMove(mistake.moveNumber)"));
  assert.ok(
    view.includes(
      "reviewLink(report.keyMoment.moveNumber,copy(report.keyMoment.description))",
    ),
  );
  assert.ok(view.includes("reviewLink(mistake.moveNumber,copy(mistake.why))"));
  const report = compact(read("components/coach/game-coach-report.tsx"));
  assert.ok(report.includes("practiceDisplayMove(session.moves,raw)"));
});
test("coaching disclosure markers and guided minimap are scoped to the review", () => {
  const css = compact(read("styles/coaching-replay-polish.css"));
  assert.ok(
    css.includes(
      "#coach-replay-workspace.coach-visual-deduction.coach-square-local-grid{margin-inline:auto;}",
    ),
  );
  assert.ok(css.includes("summary::after{"));
  assert.ok(css.includes("details[open]:is("));
  assert.ok(css.includes("summary:focus-visible{"));
  assert.ok(
    compact(read("components/coach/evidence-coach-panel.tsx")).includes(
      "<h4>{plainLessonTitle(focused.category)}</h4>",
    ),
  );
});
