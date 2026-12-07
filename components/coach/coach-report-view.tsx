import { AlertTriangle, Check, Sparkles, Target } from "lucide-react";
import Link from "next/link";

import type { CoachReport } from "@/lib/coach/types";
import { plainCoachingText, plainLessonTitle } from "@/lib/coach/plain-language";

// Renders a coaching report. Pure presentation: the report could come from the
// rule engine or an AI provider, and this component does not care which.

const SOURCE_LABEL: Record<CoachReport["source"], string> = {
  rules: "Built-in rule coach",
  openai: "OpenAI",
  anthropic: "Anthropic Claude",
  gemini: "Google Gemini",
};

function metricItems(report: CoachReport) {
  const metrics = report.metrics;
  if (!metrics) return [];
  const items: Array<{ label: string; value: string }> = [
    {
      label: "Certain reveal or chord actions",
      value: `${metrics.logicalReveals} / ${metrics.reveals + metrics.chords}`,
    },
    {
      label: "Guesses",
      value: `${metrics.guesses}${metrics.avoidableGuesses > 0 ? ` (${metrics.avoidableGuesses} avoidable)` : ""}`,
    },
    { label: "No proven-safe alternative found", value: String(metrics.forcedGuesses) },
    {
      label: "Flag accuracy",
      // No flags placed means there is no accuracy to report. Showing 100%
      // would reward not flagging at all.
      value:
        metrics.flagAccuracy === null
          ? "No flags"
          : `${Math.round(metrics.flagAccuracy * 100)}%`,
    },
    { label: "Chords", value: String(metrics.chords) },
    {
      label: "Opening click",
      value: metrics.openingCell === "unknown" ? "—" : metrics.openingCell,
    },
  ];
  return items;
}

export function CoachReportView({
  report,
  fallbackReason,
  reviewMoveHref,
  displayReviewMove,
}: {
  report: CoachReport;
  fallbackReason: string | null;
  reviewMoveHref?: (moveNumber: number) => string | null;
  displayReviewMove?: (moveNumber: number) => number;
}) {
  const items = metricItems(report);
  // Older deployments may not send mistake explanations yet; never crash the
  // whole report because one optional section is missing.
  const mistakes = report.mistakes ?? [];
  // Keep stored reports and provider text unchanged. Simplify known rule-coach copy only.
  const copy = (value: string) =>
    report.source === "rules" ? plainCoachingText(value) : value;
  const displayedMove = (raw: number) =>
    report.source === "rules" && displayReviewMove ? displayReviewMove(raw) : raw;
  function reviewLink(moveNumber: number, text: string) {
    const href = report.source === "rules" ? reviewMoveHref?.(moveNumber) : null;
    return href ? (
      <Link className="coach-lesson-link" href={href} prefetch={false}>
        {text}
      </Link>
    ) : (
      text
    );
  }

  return (
    <article className="coach-report">
      <div className="report-heading">
        <span className="report-marker" aria-hidden="true" />
        <h2>POST-GAME FEEDBACK</h2>
      </div>

      <div className="coach-report-top">
        <div className="grade-badge">
          <span className="grade-letter">{report.grade ?? "—"}</span>
          <span className="grade-score">
            {report.score === null ? "Not graded" : `${report.score}/100`}
          </span>
        </div>
        <div>
          <h3>{report.headline}</h3>
          <span className="coach-source">
            <Sparkles size={13} aria-hidden="true" />
            {SOURCE_LABEL[report.source]}
            {report.model ? ` · ${report.model}` : ""}
          </span>
        </div>
      </div>

      <p className="coach-intro">{copy(report.summary)}</p>

      {fallbackReason ? (
        <p className="coach-fallback">
          <AlertTriangle size={14} aria-hidden="true" />
          {fallbackReason}
        </p>
      ) : null}

      {items.length > 0 ? (
        <dl className="coach-metrics">
          {items.map((item) => (
            <div key={item.label} className="coach-metric">
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {report.notes.length > 0 ? (
        <div className="coach-notes">
          <span className="subtle-label">How this was analysed</span>
          <ul>
            {report.notes.map((note, index) => (
              <li key={index}>{copy(note)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {report.keyMoment ? (
        <div className="coach-keymoment">
          <span className="subtle-label">
            Key moment · move {displayedMove(report.keyMoment.moveNumber)}
          </span>
          <p>
            {reviewLink(report.keyMoment.moveNumber, copy(report.keyMoment.description))}
          </p>
          {report.keyMoment.why ? (
            <p className="coach-keymoment-why">{copy(report.keyMoment.why)}</p>
          ) : null}
          <span className="coach-coords">
            Row {report.keyMoment.row + 1}, column {report.keyMoment.col + 1}
          </span>
        </div>
      ) : null}

      <div className="coach-columns">
        <section className="coach-list">
          <h4 className="coach-list-good">
            <Check size={15} aria-hidden="true" />
            What worked
          </h4>
          <ul>
            {report.strengths.map((strength, index) => (
              <li key={index}>{copy(strength)}</li>
            ))}
          </ul>
        </section>

        <section className="coach-list">
          <h4 className="coach-list-improve">
            <Target size={15} aria-hidden="true" />
            What to work on
          </h4>
          <ul>
            {report.improvements.map((improvement, index) => (
              <li key={index}>{copy(improvement)}</li>
            ))}
          </ul>
        </section>
      </div>

      {mistakes.length > 0 ? (
        <section className="coach-mistakes" aria-label="Why each mistake happened">
          <h4 className="coach-list-improve">
            <AlertTriangle size={15} aria-hidden="true" />
            Why each mistake happened
          </h4>
          <div className="coach-mistake-list">
            {mistakes.map((mistake, index) => {
              const clueText = mistake.clues
                .map((clue) => `row ${clue.row + 1}, column ${clue.col + 1}`)
                .join("; ");
              return (
                <article
                  className="coach-mistake"
                  key={`${mistake.moveNumber}-${mistake.row}-${mistake.col}-${index}`}
                >
                  <div className="coach-mistake-head">
                    <span className="coach-mistake-move">
                      Move {displayedMove(mistake.moveNumber)}
                    </span>
                    <strong>
                      {report.source === "rules"
                        ? plainLessonTitle(mistake.title)
                        : mistake.title}
                    </strong>
                  </div>
                  <p>{reviewLink(mistake.moveNumber, copy(mistake.why))}</p>
                  <p className="coach-mistake-fix">
                    <span>Do this instead:</span> {copy(mistake.fix)}
                  </p>
                  {mistake.betterMove ? (
                    <span className="coach-coords">
                      Safe move that was available: row {mistake.betterMove.row + 1},
                      column {mistake.betterMove.col + 1}
                    </span>
                  ) : null}
                  {clueText ? (
                    <span className="coach-coords">Clues used: {clueText}</span>
                  ) : null}
                  <span className="coach-coords">
                    Square: row {mistake.row + 1}, column {mistake.col + 1}
                  </span>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="next-step">
        <span className="subtle-label">Next game</span>
        <ul className="coach-next">
          {report.nextSteps.map((step, index) => (
            <li key={index}>{copy(step)}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}
