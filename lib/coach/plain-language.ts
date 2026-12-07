// Presentation only: keep canonical evidence, scoring and saved reports unchanged.
// Unknown text passes through. Never convert uncertainty into a guarantee.
export function plainLessonTitle(title: string): string {
  switch (title) {
    case "Flagged a proven-safe square":
      return "Flagged a safe square";
    case "Opened a proven mine":
      return "Opened a known mine";
    case "Correct logical flag":
      return "Correct flag supported by the numbers";
    case "Guaranteed-safe reveal":
      return "Opened a definitely safe square";
    case "Supported chord":
      return "Safely opened surrounding squares (chord)";
    default:
      return title;
  }
}

export function plainCoachingText(text: string): string {
  const summary =
    /^Reviewed (\d+) post-opening actions: (\d+) proven good, (\d+) proven mistakes, (\d+) unresolved\. (\d+)% of safe squares cleared\.$/.exec(
      text,
    );
  if (summary) {
    const [, total, good, mistakes, uncertain, cleared] = summary;
    return `Reviewed ${total} moves after the opening click: ${good} confirmed good moves, ${mistakes} confirmed mistakes, and ${uncertain} moves the coach could not judge. ${cleared}% of safe squares cleared.`;
  }
  return text
    .replaceAll(
      "Only facts derivable from the board visible before each move are used for coaching. No proof means insufficient evidence, not proof that a guess was unavoidable. Results are from this one completed game, not a long-term player profile.",
      "The coach uses only the numbers and squares you could see before each move. If the coach cannot tell whether a move was good or a mistake, that does not mean a guess was unavoidable. This report describes this game only, not your overall skill.",
    )
    .replaceAll(
      "Grade uses the shared Practice learning score. No provable post-opening decision means no grade.",
      "The grade is based on your Practice learning score. If the coach cannot confirm any decision after the opening click, it does not give a grade.",
    )
    .replace(
      /The flag at (row \d+, column \d+) was supported by a visible-board deduction\./g,
      "The numbers you could see showed that your flag at $1 was correct.",
    )
    .replace(
      /The reveal at (row \d+, column \d+) followed a proven-safe deduction\./g,
      "The numbers you could see showed that $1 was safe to open.",
    )
    .replace(
      /Every covered square opened by this chord at (row \d+, column \d+) had been proven safe\./g,
      "Before you opened the surrounding squares at $1 (chording), the numbers showed they were all safe.",
    )
    .replace(
      /A flag was placed at (row \d+, column \d+), even though the visible board proved it was safe\./g,
      "You flagged $1, but the numbers showed that square was safe.",
    )
    .replace(
      /The action at (row \d+, column \d+) opened a square that the visible board had already proven was mined\./g,
      "Your move at $1 opened a square that the numbers had already shown contained a mine.",
    )
    .replace(
      /Comparing visible number constraints proves this cell is safe\./g,
      "Comparing the numbers you could see shows this square is safe.",
    )
    .replaceAll(
      "The visible-board deductions proved all opened squares safe before the chord.",
      "Before the chord, the numbers showed that every square it opened was safe.",
    )
    .replaceAll(
      "Try the same deduction on your next Practice board before increasing your speed.",
      "Try using the same logic in your next Practice game before working on speed.",
    );
}

// The saved account ID or same-tab handoff identifies this exact recording.
// Do not silently choose an unrelated recent game if neither is available.
export function practiceReviewHref(
  reviewId: string | null,
  savedId: string | null,
): string | null {
  if (savedId) return `/coaching?source=practice&gameId=${encodeURIComponent(savedId)}`;
  if (reviewId)
    return `/coaching?source=practice&reviewId=${encodeURIComponent(reviewId)}`;
  return null;
}

/** Only explicit, valid raw recording move numbers become deep links. */
export function practiceReviewMoveHref(
  reviewId: string | null,
  savedId: string | null,
  moveNumber: number,
): string | null {
  const href = practiceReviewHref(reviewId, savedId);
  if (!href || !Number.isSafeInteger(moveNumber) || moveNumber < 1) return null;
  return `${href}&focusMove=${moveNumber}`;
}

/** A URL is only a selection request. openGame checks it against the verified replay. */
export function parsePracticeFocusMove(params: URLSearchParams): number | null {
  if (params.get("source") !== "practice") return null;
  const values = params.getAll("focusMove");
  if (values.length !== 1 || !/^[1-9]\d*$/.test(values[0])) return null;
  const move = Number(values[0]);
  return Number.isSafeInteger(move) ? move : null;
}
