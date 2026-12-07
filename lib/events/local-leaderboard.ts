export type LeaderboardEntry = {
  rank: number;
  displayName: string;
  durationMs: number;
};

export type LeaderboardSnapshot = {
  entries: LeaderboardEntry[];
  rankedCount: number;
  isOpen: boolean;
  updatedAt: string;
};

type BestClear = { id: string; displayName: string; durationMs: number };

/** Only the explicitly selected, consented supervised winning rows enter this function. */
export function parseLeaderboardParticipant(value: unknown): BestClear | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(row.id) ||
    typeof row.first_name !== "string" ||
    !row.first_name.trim() ||
    [...row.first_name].length > 40 ||
    typeof row.last_initial !== "string" ||
    [...row.last_initial].length !== 1 ||
    !Array.isArray(row.competition_local_attempts) ||
    row.competition_local_attempts.length < 1 ||
    row.competition_local_attempts.length > 3
  )
    return null;
  const scores: number[] = [];
  for (const attempt of row.competition_local_attempts) {
    if (
      !attempt ||
      attempt.status !== "won" ||
      !Number.isSafeInteger(attempt.duration_ms) ||
      attempt.duration_ms < 0 ||
      attempt.duration_ms > 2147483647
    )
      return null;
    scores.push(attempt.duration_ms);
  }
  return {
    id: row.id,
    displayName: `${row.first_name} ${row.last_initial}.`,
    durationMs: Math.min(...scores),
  };
}

/** Standard competition ranking (1, 1, 3). UUID is only a stable display order for ties. */
export function rankLeaderboard(
  clears: BestClear[],
): Pick<LeaderboardSnapshot, "entries" | "rankedCount"> {
  const unique = new Map<string, BestClear>();
  for (const clear of clears) {
    const previous = unique.get(clear.id);
    if (!previous || clear.durationMs < previous.durationMs) unique.set(clear.id, clear);
  }
  const sorted = [...unique.values()].sort(
    (a, b) => a.durationMs - b.durationMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  let rank = 0;
  const entries = sorted
    .map((clear, index): LeaderboardEntry => {
      if (index === 0 || sorted[index - 1].durationMs !== clear.durationMs)
        rank = index + 1;
      return { rank, displayName: clear.displayName, durationMs: clear.durationMs };
    })
    .filter((entry) => entry.rank <= 10);
  return { entries, rankedCount: sorted.length };
}

/** Show every scoring digit so distinct scores never appear to be exact ties. */
export function formatLeaderboardTime(ms: number): string {
  return `${Math.floor(ms / 60000)
    .toString()
    .padStart(2, "0")}:${Math.floor((ms % 60000) / 1000)
    .toString()
    .padStart(2, "0")}.${(ms % 1000).toString().padStart(3, "0")}`;
}
