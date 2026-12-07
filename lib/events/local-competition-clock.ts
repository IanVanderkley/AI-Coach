/** Supervised local results are not server-verified online scores. */
export type CompetitionBoardResult = {
  outcome: "won" | "lost";
  durationMs: number;
};

/** Freeze the result at the last accepted action rather than a later render. */
export function completedCompetitionMs(lastMoveMs: unknown): number {
  if (typeof lastMoveMs !== "number" || !Number.isFinite(lastMoveMs) || lastMoveMs < 0) {
    throw new Error("Invalid competition completion timestamp");
  }
  const duration = Math.floor(lastMoveMs);
  if (!Number.isSafeInteger(duration)) throw new Error("Invalid competition duration");
  return duration;
}

/** Display centiseconds while retaining integer milliseconds for ranking. */
export function formatCompetitionTime(ms: number): string {
  const centiseconds = Math.floor(Math.max(0, ms) / 10);
  return `${Math.floor(centiseconds / 6000)
    .toString()
    .padStart(2, "0")}:${Math.floor((centiseconds / 100) % 60)
    .toString()
    .padStart(2, "0")}.${(centiseconds % 100).toString().padStart(2, "0")}`;
}
