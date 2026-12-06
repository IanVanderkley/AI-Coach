export type AttemptStatus = "active" | "won" | "lost" | "abandoned";
export type MoveAction = "reveal" | "flag" | "chord" | "abandon";
export type VisibleAttempt = {
  id: string;
  participantId: string;
  attemptNo: number;
  status: AttemptStatus;
  revision: number;
  startedAt: string | null;
  durationMs: number | null;
  flagged: number[];
  revealed: { index: number; adjacentMines: number }[];
};
export type EventGame = {
  participantId: string;
  participantName: string;
  open: boolean;
  attempt: VisibleAttempt | null;
  bestMs: number | null;
};
export type GameResult = { ok: true; game: EventGame } | { ok: false; error: string };
export type MoveResult =
  | { ok: true; attempt: VisibleAttempt }
  | { ok: false; error: string };

export function isEventId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}
function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  );
}
function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
export function parseEventMove(value: unknown) {
  const m = object(value);
  if (!m || !isEventId(m.id) || !integer(m.revision, 0, 2147483647)) return null;
  if (
    m.action !== "reveal" &&
    m.action !== "flag" &&
    m.action !== "chord" &&
    m.action !== "abandon"
  )
    return null;
  if (m.action === "abandon" ? m.cell !== null : !integer(m.cell, 0, 80)) return null;
  return {
    id: m.id,
    revision: m.revision,
    action: m.action,
    cell: m.cell as number | null,
  };
}
export function parseVisibleAttempt(
  value: unknown,
  participantId: string,
): VisibleAttempt | null {
  const a = object(value);
  if (
    !a ||
    !isEventId(a.id) ||
    a.participantId !== participantId ||
    !integer(a.attemptNo, 1, 3) ||
    !integer(a.revision, 0, 2147483647)
  )
    return null;
  if (
    a.status !== "active" &&
    a.status !== "won" &&
    a.status !== "lost" &&
    a.status !== "abandoned"
  )
    return null;
  if (
    a.startedAt !== null &&
    (typeof a.startedAt !== "string" || !Number.isFinite(Date.parse(a.startedAt)))
  )
    return null;
  if (
    a.status === "won"
      ? !integer(a.durationMs, 0, Number.MAX_SAFE_INTEGER)
      : a.durationMs !== null
  )
    return null;
  if (
    !Array.isArray(a.flagged) ||
    a.flagged.length > 10 ||
    !a.flagged.every((n) => integer(n, 0, 80)) ||
    new Set(a.flagged).size !== a.flagged.length
  )
    return null;
  if (!Array.isArray(a.revealed) || a.revealed.length > 71) return null;
  const revealed: VisibleAttempt["revealed"] = [];
  const seen = new Set<number>(a.flagged);
  for (const item of a.revealed) {
    const c = object(item);
    if (
      !c ||
      !integer(c.index, 0, 80) ||
      !integer(c.adjacentMines, 0, 8) ||
      seen.has(c.index)
    )
      return null;
    seen.add(c.index);
    revealed.push({ index: c.index, adjacentMines: c.adjacentMines });
  }
  if (
    (a.status === "won") !== (revealed.length === 71) ||
    (revealed.length > 0 && a.startedAt === null)
  )
    return null;
  // Explicit projection: never forward extra RPC fields, even if the database contract changes.
  return {
    id: a.id,
    participantId,
    attemptNo: a.attemptNo,
    status: a.status,
    revision: a.revision,
    startedAt: a.startedAt as string | null,
    durationMs: a.durationMs as number | null,
    flagged: [...a.flagged],
    revealed,
  };
}
export function formatEventTime(ms: number) {
  const centiseconds = Math.max(0, Math.floor(ms / 10));
  return `${Math.floor(centiseconds / 6000)
    .toString()
    .padStart(2, "0")}:${Math.floor((centiseconds / 100) % 60)
    .toString()
    .padStart(2, "0")}.${(centiseconds % 100).toString().padStart(2, "0")}`;
}
