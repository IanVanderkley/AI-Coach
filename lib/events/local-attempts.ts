export type LocalAttemptStatus = "active" | "won" | "lost" | "abandoned";
export type LocalAttemptReceipt = {
  id: string;
  participantId: string;
  attemptNo: number;
  status: LocalAttemptStatus;
  durationMs: number | null;
  scoreSource: "supervised_local";
};
export type LocalAttemptResult =
  | { ok: true; attempt: LocalAttemptReceipt }
  | { ok: false; error: string };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function uuid(value: unknown): string | null {
  return typeof value === "string" && uuidPattern.test(value)
    ? value.toLowerCase()
    : null;
}
function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  );
}

export function parseLocalReservation(value: unknown) {
  const input = object(value);
  if (!input) return null;
  const participantId = uuid(input.participantId);
  const requestId = uuid(input.requestId);
  if (!participantId || !requestId || !integer(input.previousAttemptNo, 0, 2))
    return null;
  return { participantId, requestId, previousAttemptNo: input.previousAttemptNo };
}

export function parseLocalFinish(value: unknown) {
  const input = object(value);
  if (!input) return null;
  const participantId = uuid(input.participantId);
  const attemptId = uuid(input.attemptId);
  if (!participantId || !attemptId) return null;
  const status = input.status;
  if (status !== "won" && status !== "lost" && status !== "abandoned") return null;
  const durationMs = input.durationMs;
  if (status === "won" ? !integer(durationMs, 0, 2147483647) : durationMs !== null)
    return null;
  return { participantId, attemptId, status, durationMs: durationMs as number | null };
}

export function parseLocalAttemptReceipt(
  value: unknown,
  participantId: string,
  attemptId: string,
): LocalAttemptReceipt | null {
  const a = object(value);
  if (
    !a ||
    uuid(a.id) !== attemptId ||
    uuid(a.participantId) !== participantId ||
    !integer(a.attemptNo, 1, 3) ||
    a.scoreSource !== "supervised_local"
  )
    return null;
  const status = a.status;
  if (
    status !== "active" &&
    status !== "won" &&
    status !== "lost" &&
    status !== "abandoned"
  )
    return null;
  if (status === "won" ? !integer(a.durationMs, 0, 2147483647) : a.durationMs !== null)
    return null;
  return {
    id: attemptId,
    participantId,
    attemptNo: a.attemptNo,
    status,
    durationMs: a.durationMs as number | null,
    scoreSource: "supervised_local",
  };
}
