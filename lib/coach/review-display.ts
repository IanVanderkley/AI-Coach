import type { TeachingExplanation } from "./teaching-review.ts";

/** Conservative comparison: never hide a different deduction, target or snapshot. */
export function sameTeachingProof(
  a?: TeachingExplanation,
  b?: TeachingExplanation,
): boolean {
  return Boolean(
    a &&
      b &&
      a.board === b.board &&
      a.columns === b.columns &&
      a.steps.length > 0 &&
      a.steps.length === b.steps.length &&
      JSON.stringify(a.steps) === JSON.stringify(b.steps) &&
      JSON.stringify(a.targets) === JSON.stringify(b.targets),
  );
}

/** Live Practice only: revealCell records a reveal after rejecting covered/flagged no-ops.
 * Use the opening as Move 0, like the replay; never change raw action IDs or link URLs. */
export function practiceDisplayMove(
  moves: readonly { action: string }[],
  raw: number,
): number {
  const opening = moves.findIndex((move) => move.action === "reveal");
  if (opening < 0 || !Number.isSafeInteger(raw) || raw <= opening || raw > moves.length)
    return raw;
  return raw - opening - 1;
}
