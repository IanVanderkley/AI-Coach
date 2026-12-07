import type { AdvancedSnapshot } from "./advanced-square-analysis.ts";
import type { GameplayMove } from "./types";

/** Presentation-only classification of a verified BEFORE snapshot. Flags are not facts. */
export function summarizeMoveRisk(snapshot: AdvancedSnapshot, move: GameplayMove) {
  const { context, probability, conflict } = snapshot;
  const { board, columns } = context;
  const rows = board.length / columns;
  if (
    conflict ||
    (probability.status !== "complete" && probability.status !== "limited") ||
    !Number.isInteger(move.row) ||
    !Number.isInteger(move.col) ||
    move.row < 0 ||
    move.row >= rows ||
    move.col < 0 ||
    move.col >= columns
  )
    return null;
  const chosen = move.row * columns + move.col;
  const covered = board.flatMap((cell, i) => (cell.revealed ? [] : [i]));
  const targets =
    move.action === "reveal" && !board[chosen].revealed && !board[chosen].flagged
      ? [chosen]
      : move.action === "chord" && board[chosen].revealed
        ? covered.filter(
            (i) =>
              !board[i].flagged &&
              Math.abs(Math.floor(i / columns) - move.row) <= 1 &&
              Math.abs((i % columns) - move.col) <= 1,
          )
        : [];
  if (!targets.length) return null;
  const complete = probability.status === "complete";
  const total = complete ? probability.totalLayouts : null;
  const counts = new Map(probability.squares.map((s) => [s.index, s.mineLayouts]));
  if (complete && (total === "0" || covered.some((i) => !counts.has(i)))) return null;
  const safe = covered.filter((i) =>
    complete ? counts.get(i) === "0" : context.safe.has(i),
  );
  const mines = covered.filter((i) =>
    complete ? counts.get(i) === total : context.mines.has(i),
  );
  const uncertain = covered.filter((i) => !safe.includes(i) && !mines.includes(i));
  const action = targets.some((i) => mines.includes(i))
    ? "known-mine"
    : targets.every((i) => safe.includes(i))
      ? "safe"
      : "uncertain";
  const alternatives = safe.filter((i) => !targets.includes(i));
  const available = covered.filter((i) => !board[i].flagged && !mines.includes(i));
  const bestCount =
    complete && available.length
      ? available.reduce(
          (best, i) => (BigInt(counts.get(i)!) < BigInt(best) ? counts.get(i)! : best),
          total!,
        )
      : null;
  return {
    complete,
    action,
    status: safe.length
      ? "safe-available"
      : !complete
        ? "limited"
        : uncertain.length
          ? "guess-required"
          : "only-mines",
    safe: safe.map((index) => ({ index, flagged: board[index].flagged })),
    alternatives: alternatives.map((index) => ({ index, flagged: board[index].flagged })),
    targets: targets.map((index) => ({
      index,
      mineLayouts: complete ? counts.get(index)! : null,
    })),
    total,
    best: bestCount === null ? [] : available.filter((i) => counts.get(i) === bestCount),
    bestCount,
  } as const;
}
