export type PracticeReviewKind = "correct-flag" | "wrong-flag" | "hit" | "mine";

// Only a finished, ordinary Practice game can disclose mine correctness.
export function practiceReviewKind(
  status: "ready" | "playing" | "won" | "lost",
  isCompetition: boolean,
  cell: { mine: boolean; flagged: boolean },
  isExploded: boolean,
): PracticeReviewKind | null {
  if (isCompetition || (status !== "won" && status !== "lost")) return null;
  if (status === "lost" && isExploded && cell.mine) return "hit";
  if (cell.flagged) return cell.mine ? "correct-flag" : "wrong-flag";
  return cell.mine ? "mine" : null;
}

export const practiceReviewLabels: Record<PracticeReviewKind, string> = {
  "correct-flag": "Correctly flagged mine",
  "wrong-flag": "Incorrect flag, safe square",
  hit: "Mine that ended the game",
  mine: "Unflagged mine",
};
