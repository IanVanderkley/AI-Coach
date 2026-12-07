"use server";

import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  parseLocalAttemptReceipt,
  parseLocalFinish,
  parseLocalReservation,
  type LocalAttemptResult,
} from "@/lib/events/local-attempts";

const unavailable = {
  ok: false,
  error: "Could not confirm the attempt. Check its saved state before continuing.",
} as const;
const denied = { ok: false, error: "Administrator access required." } as const;

// The caller must retain the same request ID if the response is uncertain.
// The database, not the UI, owns attempt reservations and terminal transitions.
export async function reserveLocalAttempt(input: unknown): Promise<LocalAttemptResult> {
  try {
    if (!(await getVerifiedAdministrator())) return denied;
    const request = parseLocalReservation(input);
    if (!request) return unavailable;
    const { data, error } = await createAdminClient().rpc(
      "reserve_local_competition_attempt",
      {
        p_participant_id: request.participantId,
        p_request_id: request.requestId,
        p_previous_attempt_no: request.previousAttemptNo,
      },
    );
    const attempt = parseLocalAttemptReceipt(
      data,
      request.participantId,
      request.requestId,
    );
    if (error || !attempt || attempt.attemptNo !== request.previousAttemptNo + 1)
      return unavailable;
    return { ok: true, attempt };
  } catch {
    return unavailable;
  }
}

// Supervised scores are trusted staff-operated results, not server-verified wins.
export async function finishLocalAttempt(input: unknown): Promise<LocalAttemptResult> {
  try {
    if (!(await getVerifiedAdministrator())) return denied;
    const request = parseLocalFinish(input);
    if (!request) return unavailable;
    const { data, error } = await createAdminClient().rpc(
      "finish_local_competition_attempt",
      {
        p_participant_id: request.participantId,
        p_attempt_id: request.attemptId,
        p_status: request.status,
        p_duration_ms: request.durationMs,
      },
    );
    const attempt = parseLocalAttemptReceipt(
      data,
      request.participantId,
      request.attemptId,
    );
    if (
      error ||
      !attempt ||
      attempt.status !== request.status ||
      attempt.durationMs !== request.durationMs
    )
      return unavailable;
    return { ok: true, attempt };
  } catch {
    return unavailable;
  }
}
