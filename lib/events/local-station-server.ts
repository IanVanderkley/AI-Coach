import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID } from "@/lib/events/registration";
import { parseStationAttempts, type StationSnapshot } from "@/lib/events/local-station";

// Only called by the freshly authorized station page. Select no contact information.
export async function loadLocalStation(
  participantId: string,
): Promise<StationSnapshot | null> {
  try {
    const admin = createAdminClient();
    const [event, participant, attempts] = await Promise.all([
      admin
        .from("competition_events")
        .select("is_open, attempt_limit")
        .eq("id", EVENT_ID)
        .single(),
      admin
        .from("competition_participants")
        .select("id, first_name, last_initial, gameplay_mode")
        .eq("event_id", EVENT_ID)
        .eq("id", participantId)
        .single(),
      admin
        .from("competition_local_attempts")
        .select("id, participant_id, attempt_no, status, duration_ms")
        .eq("participant_id", participantId)
        .order("attempt_no")
        .limit(4),
    ]);
    if (
      event.error ||
      participant.error ||
      attempts.error ||
      !event.data ||
      !participant.data
    )
      return null;
    const p = participant.data;
    const e = event.data;
    const records = parseStationAttempts(attempts.data, participantId);
    if (
      !records ||
      p.id !== participantId ||
      typeof p.first_name !== "string" ||
      typeof p.last_initial !== "string" ||
      typeof e.is_open !== "boolean" ||
      e.attempt_limit !== 3 ||
      ![null, "online_verified", "supervised_local"].includes(p.gameplay_mode) ||
      (records.length > 0 && p.gameplay_mode !== "supervised_local")
    )
      return null;
    return {
      participantId,
      displayName: `${p.first_name} ${p.last_initial}.`,
      isOpen: e.is_open,
      limit: e.attempt_limit,
      attempts: records,
      onlineOnly: p.gameplay_mode === "online_verified",
    };
  } catch {
    return null;
  }
}
