import { riskPercent, type AdvancedSnapshot } from "@/lib/coach/advanced-square-analysis";
import { summarizeMoveRisk } from "@/lib/coach/move-risk";
import { cellLabel } from "@/lib/coach/teaching-review";
import type { ReplayFrame } from "@/lib/coach/verified-replay";

export function MoveRiskPanel({
  frame,
  columns,
  snapshot,
  onAnalyze,
}: {
  frame: ReplayFrame;
  columns: number;
  snapshot: AdvancedSnapshot | null;
  onAnalyze: () => void;
}) {
  const result =
    snapshot && snapshot.context.board === frame.before
      ? summarizeMoveRisk(snapshot, frame.move)
      : null;
  const safe = frame.deductions.safe.filter((p) => !frame.before[p.index].revealed);
  const locations = (items: readonly { index: number; flagged: boolean }[]) =>
    items
      .slice(0, 4)
      .map(
        ({ index, flagged }) =>
          `${cellLabel(index, columns)}${flagged ? " (remove flag first)" : ""}`,
      )
      .join("; ") + (items.length > 4 ? ` and ${items.length - 4} more` : "");
  return (
    <details className="coach-move-risk">
      <summary>Was a guess necessary?</summary>
      <p className="verified-note">
        Uses the board before this recorded move. Does not change your learning score.
      </p>
      <p>
        {safe.length
          ? `The basic solver found ${safe.length} proven-safe covered ${safe.length === 1 ? "square" : "squares"}.`
          : "The basic solver found no proven-safe covered square. That alone does not prove a guess was necessary."}
      </p>
      {!snapshot ? (
        <button type="button" className="coach-btn secondary" onClick={onAnalyze}>
          Check this move and calculate risk
        </button>
      ) : !result ? (
        <p role="status">
          A risk assessment is unavailable for this move. No probabilities are claimed.
        </p>
      ) : (
        <div aria-live="polite">
          <p>
            <strong>
              {result.status === "safe-available"
                ? "A guaranteed-safe square was available."
                : result.status === "guess-required"
                  ? "No guaranteed-safe reveal was available under the exact model."
                  : result.status === "only-mines"
                    ? "Only proven mines remain covered."
                    : "Search limit reached: a necessary guess is not established."}
            </strong>
          </p>
          <p>
            {result.action === "known-mine"
              ? "The recorded action would open at least one proven mine."
              : result.action === "safe"
                ? "Every square opened by this action was proven safe."
                : "At least one square opened by this action was not proven safe."}
          </p>
          {result.alternatives.length > 0 && (
            <p>
              Safe alternatives ({result.alternatives.length}):{" "}
              {locations(result.alternatives)}.
            </p>
          )}
          {result.complete && result.total ? (
            <>
              <p>
                <strong>Calculated risk per square</strong>
              </p>
              <ul>
                {result.targets.map((target) => (
                  <li key={target.index}>
                    {cellLabel(target.index, columns)}:{" "}
                    {riskPercent(BigInt(target.mineLayouts!), BigInt(result.total!))} mine
                    risk
                  </li>
                ))}
              </ul>
              {frame.move.action === "chord" && (
                <p>
                  These are individual risks, not the combined probability that the chord
                  survives.
                </p>
              )}
              {result.bestCount !== null && result.bestCount !== "0" && (
                <p>
                  Lowest-risk unflagged reveal:{" "}
                  {result.best
                    .slice(0, 4)
                    .map((i) => cellLabel(i, columns))
                    .join("; ")}
                  {result.best.length > 4 ? ` and ${result.best.length - 4} more` : ""} ·{" "}
                  {riskPercent(BigInt(result.bestCount), BigInt(result.total))} mine risk.
                </p>
              )}
              <p className="verified-note">
                Probabilities assume equally likely compatible full-board mine layouts.
                Actual board generation may affect the odds. Flags are not evidence.
              </p>
            </>
          ) : (
            <p>
              Only supported rule deductions are shown. No incomplete probability
              estimates are displayed.
            </p>
          )}
        </div>
      )}
    </details>
  );
}
