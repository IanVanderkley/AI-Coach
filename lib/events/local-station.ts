import {
  parseLocalAttemptReceipt,
  parseLocalFinish,
  type LocalAttemptReceipt,
} from "./local-attempts.ts";

export type StationSnapshot = {
  participantId: string;
  displayName: string;
  isOpen: boolean;
  limit: number;
  attempts: LocalAttemptReceipt[];
  onlineOnly: boolean;
};
export type PendingResult = NonNullable<ReturnType<typeof parseLocalFinish>>;

export function parseStationAttempts(
  value: unknown,
  participantId: string,
): LocalAttemptReceipt[] | null {
  if (!Array.isArray(value) || value.length > 3) return null;
  const attempts: LocalAttemptReceipt[] = [];
  for (const row of value) {
    if (!row || typeof row.id !== "string" || row.participant_id !== participantId)
      return null;
    const receipt = parseLocalAttemptReceipt(
      {
        id: row.id,
        participantId: row.participant_id,
        attemptNo: row.attempt_no,
        status: row.status,
        durationMs: row.duration_ms,
        scoreSource: "supervised_local",
      },
      participantId,
      row.id,
    );
    if (
      !receipt ||
      receipt.attemptNo !== attempts.length + 1 ||
      attempts.some((a) => a.id === receipt.id || a.status === "active")
    )
      return null;
    attempts.push(receipt);
  }
  return attempts;
}

export function bestStationTime(attempts: LocalAttemptReceipt[]): number | null {
  const wins = attempts.flatMap((a) =>
    a.status === "won" && a.durationMs !== null ? [a.durationMs] : [],
  );
  return wins.length ? Math.min(...wins) : null;
}

export function pendingResultKey(participantId: string, attemptId: string): string {
  return `ai-coach:emergex:pending:${participantId}:${attemptId}`;
}

// Stored results are retry evidence only. They never authorize a new board or bypass the RPC.
export function readPendingResult(
  storage: Pick<Storage, "getItem">,
  attempt: LocalAttemptReceipt,
): PendingResult | null {
  try {
    const raw = storage.getItem(pendingResultKey(attempt.participantId, attempt.id));
    const result = raw ? parseLocalFinish(JSON.parse(raw)) : null;
    return result &&
      result.participantId === attempt.participantId &&
      result.attemptId === attempt.id
      ? result
      : null;
  } catch {
    return null;
  }
}
