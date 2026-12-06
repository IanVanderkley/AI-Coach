import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID } from "./registration";
import { parseVisibleAttempt, type EventGame } from "./gameplay";

// Internal only. Callers must freshly verify administrator access first.
export async function loadEventGame(participantId: string): Promise<EventGame | null> {
  const db = createAdminClient();
  const participant = await db
    .from("competition_participants")
    .select("id, first_name, last_initial")
    .eq("event_id", EVENT_ID)
    .eq("id", participantId)
    .maybeSingle();
  if (participant.error) throw new Error("Participant lookup failed");
  if (!participant.data) return null;
  const [event, attempts] = await Promise.all([
    db.from("competition_events").select("is_open").eq("id", EVENT_ID).single(),
    db
      .from("competition_attempts")
      .select("id, attempt_no, status, duration_ms")
      .eq("participant_id", participantId)
      .order("attempt_no", { ascending: false })
      .limit(3),
  ]);
  if (event.error || !event.data || attempts.error || !attempts.data)
    throw new Error("Event lookup failed");
  const latest = attempts.data[0];
  let attempt: EventGame["attempt"] = null;
  if (latest) {
    const { data, error } = await db.rpc("competition_visible_attempt", {
      p_id: latest.id,
    });
    attempt = parseVisibleAttempt(data, participantId);
    if (error || !attempt || attempt.id !== latest.id)
      throw new Error("Attempt lookup failed");
  }
  const wins = attempts.data
    .filter((a) => a.status === "won" && typeof a.duration_ms === "number")
    .map((a) => Number(a.duration_ms));
  if (attempt?.status === "won" && attempt.durationMs !== null)
    wins.push(attempt.durationMs);
  return {
    participantId,
    participantName: `${participant.data.first_name} ${participant.data.last_initial}.`,
    open: event.data.is_open === true,
    attempt,
    bestMs: wins.length ? Math.min(...wins) : null,
  };
}

// A stable request ID per participant and attempt slot makes concurrent start
// requests for that slot idempotent. It is not an authentication credential.
export function eventAttemptRequestId(participantId: string, attemptNo: number) {
  const bytes = createHash("sha256")
    .update(`emergex-2026:attempt:${participantId.toLowerCase()}:${attemptNo}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 0x40;
  bytes[8] = (bytes[8] & 63) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
