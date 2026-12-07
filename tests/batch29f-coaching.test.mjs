import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { summarizeMoveRisk } from "../lib/coach/move-risk.ts";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compact = (s) => s.replace(/\s+/g, "").replace(/,([)}\]])/g, "$1");
const cell = (revealed = false, flagged = false) => ({
  revealed,
  flagged,
  exploded: false,
  adjacentMines: revealed ? 1 : null,
});
const board = [cell(true), cell(), cell(false, true), cell()];
const reveal = { row: 0, col: 1, action: "reveal" };
function snapshot(counts, status = "complete", safe = [], mines = []) {
  return {
    context: { board, columns: 2, safe: new Set(safe), mines: new Set(mines) },
    conflict: false,
    probability:
      status === "complete"
        ? {
            status,
            totalLayouts: "2",
            squares: counts.map((mineLayouts, i) => ({ index: i + 1, mineLayouts })),
          }
        : { status, squares: [] },
  };
}
test("exact risk identifies safe flagged squares and keeps raw individual counts", () => {
  const r = summarizeMoveRisk(snapshot(["1", "0", "1"]), reveal);
  assert.equal(r.status, "safe-available");
  assert.equal(r.action, "uncertain");
  assert.deepEqual(r.alternatives, [{ index: 2, flagged: true }]);
  assert.deepEqual(r.targets, [{ index: 1, mineLayouts: "1" }]);
  assert.deepEqual(r.best, [1, 3]);
});
test("no safe reveal is established only with a complete compatible-layout count", () => {
  assert.equal(
    summarizeMoveRisk(snapshot(["1", "1", "2"]), reveal).status,
    "guess-required",
  );
  assert.equal(summarizeMoveRisk(snapshot([], "limited"), reveal).status, "limited");
  const r = summarizeMoveRisk(snapshot([], "limited", [2]), reveal);
  assert.equal(r.status, "safe-available");
  assert.equal(r.total, null);
  assert.equal(r.targets[0].mineLayouts, null);
});
test("chord assesses only covered unflagged neighbours and never multiplies risks", () => {
  const r = summarizeMoveRisk(snapshot(["2", "0", "0"]), {
    row: 0,
    col: 0,
    action: "chord",
  });
  assert.equal(r.action, "known-mine");
  assert.deepEqual(
    r.targets.map((t) => t.index),
    [1, 3],
  );
  assert.equal(r.targets[0].mineLayouts, "2");
});
test("invalid evidence, flagged clicks, and terminal snapshots do not yield risk claims", () => {
  assert.equal(
    summarizeMoveRisk({ ...snapshot(["1", "0", "1"]), conflict: true }, reveal),
    null,
  );
  assert.equal(summarizeMoveRisk(snapshot([], "terminal"), reveal), null);
  assert.equal(
    summarizeMoveRisk(snapshot(["1", "0", "1"]), { row: 1, col: 0, action: "reveal" }),
    null,
  );
  assert.equal(
    summarizeMoveRisk(snapshot(["1", "0", "1"]), { row: 9, col: 0, action: "reveal" }),
    null,
  );
});
test("review risk and guided questions reuse the selected pre-move evidence without a provider", () => {
  const ui = compact(read("components/coach/verified-replay-panel.tsx"));
  assert.ok(ui.includes("<MoveRiskPanel"));
  assert.ok(ui.includes("showProofs&&!opening&&"));
  assert.ok(ui.includes("key={`move-questions-${current.actionNumber}-${inspected}`}"));
  const risk = read("components/coach/move-risk-panel.tsx");
  assert.match(risk, /snapshot.context.board === frame.before/);
  assert.match(risk, /not the combined probability/);
  const q = read("components/coach/local-coach-questions.tsx");
  assert.doesNotMatch(q + risk, /fetch\(|localStorage|sessionStorage|\/api\//);
  assert.match(q, /aria-live="polite"/);
  assert.match(read("components/coach/teaching-proof.tsx"), /Ask about this proof step/);
  assert.match(
    read("components/coach/square-analysis-panel.tsx"),
    /Ask about this visual step/,
  );
});
test("review training retries only exact limited search and classifies a proven chord target", () => {
  const exercise = compact(read("lib/coach/training-exercise.ts"));
  assert.ok(exercise.includes('retryReduced&&initial.status==="limited"'));
  assert.ok(exercise.includes('if(exact.status!=="complete")'));
  const review = compact(read("lib/coach/training-from-review.ts"));
  assert.ok(review.includes("if(knownMineChord)"));
  assert.ok(review.includes("solution.indices.find("));
  assert.ok(review.includes('objective:{kind:"classify-square",index:target}'));
  assert.ok(review.includes('solution:{kind:"classify-square",classification:"mine"}'));
  assert.match(
    read("components/coach/training-panel.tsx"),
    /these\s+are\s+general\s+examples,\s+not\s+positions\s+from\s+your\s+game/,
  );
});

test("personalized review training can retry a large exact component after logical reduction", async () => {
  const { prepareTrainingExercise } = await import("../lib/coach/training-exercise.ts");
  const cells = Array.from({ length: 64 }, (_, i) =>
    (Math.floor(i / 8) + (i % 8)) % 2 === 0 ? 0 : "covered",
  );
  const raw = {
    version: 1,
    id: "reduced",
    title: "Reduced exact",
    difficulty: "beginner",
    rows: 8,
    columns: 8,
    mineCount: 0,
    cells,
    objective: { kind: "classify-square", index: 1 },
  };
  assert.deepEqual(prepareTrainingExercise(raw), { ok: false, reason: "limited" });
  const result = prepareTrainingExercise(raw, true);
  assert.equal(result.ok, true);
  assert.deepEqual(result.prepared.solution, {
    kind: "classify-square",
    classification: "safe",
  });
  assert.equal(result.prepared.totalLayouts, "1");
});
test("proven-mine chord produces a verified covered-square classification exercise", async () => {
  const { prepareReviewTraining } = await import("../lib/coach/training-from-review.ts");
  const before = [
    cell(false, true),
    cell(false, true),
    cell(),
    cell(true),
    { ...cell(true), adjacentMines: 2 },
    cell(true),
  ];
  const frame = {
    changed: true,
    decision: "mistake",
    mistakeType: "revealed-known-mine",
    actionNumber: 4,
    before,
    move: { row: 1, col: 1, action: "chord" },
  };
  const [prepared] = prepareReviewTraining({ rows: 2, columns: 3, mineCount: 2 }, [
    frame,
  ]);
  assert.ok(prepared);
  assert.deepEqual(prepared.exercise.objective, { kind: "classify-square", index: 2 });
  assert.deepEqual(prepared.solution, {
    kind: "classify-square",
    classification: "mine",
  });
  assert.equal(prepared.totalLayouts, "1");
  assert.deepEqual(
    prepareReviewTraining({ rows: 2, columns: 3, mineCount: 2 }, [
      {
        ...frame,
        before: before.map((c, i) => (i === 1 ? { ...c, flagged: false } : c)),
      },
    ]),
    [],
  );
});
