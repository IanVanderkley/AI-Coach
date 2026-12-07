"use client";

import Link from "next/link";
import { ArrowUpRight, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { practiceReviewHref } from "@/lib/coach/plain-language";

export function PracticeReviewAction({
  reviewId,
  saveResult,
}: {
  reviewId: string | null;
  saveResult?: Promise<string | null>;
}) {
  const [saved, setSaved] = useState<{
    promise: Promise<string | null>;
    id: string;
  } | null>(null);
  useEffect(() => {
    let current = true;
    if (saveResult) {
      void saveResult
        .then((id) => {
          if (current && id) setSaved({ promise: saveResult, id });
        })
        .catch(() => {});
    }
    return () => {
      current = false;
    };
  }, [saveResult]);
  const href = practiceReviewHref(
    reviewId,
    saved && saved.promise === saveResult ? saved.id : null,
  );
  return (
    <section className="practice-review-action" aria-label="Review your completed game">
      <div className="practice-review-action-copy">
        <Target size={21} aria-hidden="true" />
        <div>
          <strong>Learn from this game</strong>
          <p>
            Replay your moves, see what the numbers were telling you, and practice what to
            do next.
          </p>
        </div>
      </div>
      {href ? (
        <Link href={href} prefetch={false} className="practice-review-action-link">
          Review This Game <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      ) : (
        <div className="practice-review-action-fallback">
          <Link href="/coaching" className="practice-review-action-link">
            Open Coaching <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
          <small>
            A direct link is not available yet. You can browse saved games in Coaching.
          </small>
        </div>
      )}
    </section>
  );
}
