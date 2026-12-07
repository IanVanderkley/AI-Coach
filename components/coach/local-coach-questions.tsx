"use client";

import { useState } from "react";

/** Guided, deterministic Q&A scoped to the currently rendered evidence. */
export function LocalCoachQuestions({
  label,
  context,
  questions,
}: {
  label: string;
  context: string;
  questions: readonly { question: string; answer: string }[];
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const answer = selected === null ? null : questions[selected];
  return (
    <details className="coach-local-questions">
      <summary>{label}</summary>
      <p className="verified-note">{context} · Built-in coach · No AI request</p>
      <div className="coach-visual-controls" aria-label="Questions about this evidence">
        {questions.map((item, index) => (
          <button
            key={item.question}
            type="button"
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
          >
            {item.question}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        {answer && (
          <p className="coach-local-answer">
            <strong>{answer.question}</strong>
            <span>{answer.answer}</span>
          </p>
        )}
      </div>
    </details>
  );
}
