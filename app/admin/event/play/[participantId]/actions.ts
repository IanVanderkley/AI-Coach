"use server";

import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isEventId,
  parseEventMove,
  parseVisibleAttempt,
  type GameResult,
  type MoveResult,
} from "@/lib/events/gameplay";
import { EVENT_ID } from "@/lib/events/registration";
import { eventAttemptRequestId, loadEventGame } from "@/lib/events/gameplay-server";

const unavailable = {
  ok: false,
  error: "Could not verify the current game. Refresh before continuing.",
} as const;

export async function startEventGame(
  participantId: unknown,
  previousAttemptNo: unknown,
): Promise<GameResult> {
  try {
    if (!(await getVerifiedAdministrator()))
      return { ok: false, error: "Administrator access required." };
    if (
      !isEventId(participantId) ||
      typeof previousAttemptNo !== "number" ||
      !Number.isInteger(previousAttemptNo) ||
      previousAttemptNo < 0 ||
      previousAttemptNo > 2
    )
      return unavailable;
    const game = await loadEventGame(participantId);
    if (!game) return unavailable;
    // Never start a new game as a side effect of refresh or a stale request.
    if (
      game.attempt?.status === "active" ||
      (game.attempt?.attemptNo ?? 0) !== previousAttemptNo
    )
      return { ok: true, game };
    if (!game.open)
      return {
        ok: false,
        error: "Registration is closed. Refresh to check the event status.",
      };
    const { data, error } = await createAdminClient().rpc("start_competition_attempt", {
      p_participant_id: participantId,
      p_request_id: eventAttemptRequestId(participantId, previousAttemptNo + 1),
    });
    if (error || !parseVisibleAttempt(data, participantId)) return unavailable;
    const updated = await loadEventGame(participantId);
    return updated ? { ok: true, game: updated } : unavailable;
  } catch {
    return unavailable;
  }
}

export async function moveEventGame(
  participantId: unknown,
  input: unknown,
): Promise<MoveResult> {
  try {
    if (!(await getVerifiedAdministrator()))
      return { ok: false, error: "Administrator access required." };
    const move = parseEventMove(input);
    if (!isEventId(participantId) || !move) return unavailable;
    // Scope the attempt before the RPC without reading the hidden board or loading
    // the entire game. The RPC independently locks and verifies the revision.
    const db = createAdminClient();
    const scoped = await db
      .from("competition_attempts")
      .select("id, competition_participants!inner(event_id)")
      .eq("id", move.id)
      .eq("participant_id", participantId)
      .eq("competition_participants.event_id", EVENT_ID)
      .maybeSingle();
    if (scoped.error || scoped.data?.id !== move.id) return unavailable;
    const { data, error } = await db.rpc("move_competition_attempt", {
      p_id: move.id,
      p_revision: move.revision,
      p_action: move.action,
      p_cell: move.cell,
    });
    const attempt = parseVisibleAttempt(data, participantId);
    if (error || !attempt || attempt.id !== move.id) return unavailable;
    return { ok: true, attempt };
  } catch {
    return unavailable;
  }
}
