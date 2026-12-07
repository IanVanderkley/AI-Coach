import { Bomb, Check, Flag, X } from "lucide-react";

// Static mine with a burst at the fuse; the surrounding red tile marks the hit.
export function TriggeredMineIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="15" r="6" />
      <path d="m13 10 3-3m2-5v3m4 2h-3m1-4-2 2m4 5-3-1M14 2l1 3M6 14l2-2" />
    </svg>
  );
}

export function BoardReviewLegend({ showUnopened = false }: { showUnopened?: boolean }) {
  return (
    <div
      className="ranked-review-legend completed-board-legend"
      role="group"
      aria-label="Completed board legend"
    >
      <span data-review-kind="correct-flag">
        <span className="review-legend-symbol">
          <Flag fill="currentColor" aria-hidden="true" />
          <Check className="review-legend-mark" aria-hidden="true" />
        </span>
        Correct flag
      </span>
      <span data-review-kind="wrong-flag">
        <span className="review-legend-symbol">
          <Flag fill="currentColor" aria-hidden="true" />
          <X className="review-legend-mark" aria-hidden="true" />
        </span>
        Incorrect flag (safe square)
      </span>
      <span data-review-kind="hit">
        <TriggeredMineIcon /> Mine hit
      </span>
      <span data-review-kind="mine">
        <Bomb aria-hidden="true" /> Unflagged mine
      </span>
      {showUnopened && (
        <span data-review-kind="unopened">··· Previously covered safe square</span>
      )}
    </div>
  );
}
