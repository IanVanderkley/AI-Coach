import { ChevronDown, Crosshair } from "lucide-react";

// A general strategy tip shown before play, never a personalized recommendation.
export function CurrentFocus() {
  return (
    <details className="focus-panel">
      <summary className="focus-toggle" data-tip="General Practice tip">
        <Crosshair size={19} aria-hidden="true" />
        <span>Practice tip</span>
        <ChevronDown className="focus-chevron" size={17} aria-hidden="true" />
      </summary>
      <div className="focus-content">
        <span className="subtle-label">General strategy — not personalized feedback</span>
        <h2>Check before you guess.</h2>
        <p>
          Use the numbers you can see to find a square that is definitely safe before
          making a guess.
        </p>
        <div className="focus-example">
          <strong>Check the evidence behind flags.</strong>
          <p>
            A flag only marks where a player thinks a mine is. Check the numbers to make
            sure the flags are right before opening nearby squares.
          </p>
        </div>
      </div>
    </details>
  );
}
