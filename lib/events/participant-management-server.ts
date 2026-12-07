import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID } from "@/lib/events/registration";
import {
  parseManagedParticipant,
  paginateParticipants,
  type ManagedParticipant,
  type ParticipantQuery,
} from "@/lib/events/participant-management";

// The page performs fresh administrator authorization before calling this loader.
// A bounded, ordered scan allows filtering across all registrations rather than just one page.
export async function loadManagedParticipants(query: ParticipantQuery) {
  try {
    const admin = createAdminClient();
    const participants: ManagedParticipant[] = [];
    let cursor: string | null = null;
    for (let page = 0; page <= 100; page++) {
      let request = admin
        .from("competition_participants")
        .select(
          "id, first_name, last_initial, registered_at, gameplay_mode, competition_local_attempts(id, participant_id, attempt_no, status, duration_ms)",
        )
        .eq("event_id", EVENT_ID)
        .order("id", { ascending: true })
        .limit(100);
      if (cursor) request = request.gt("id", cursor);
      const { data, error } = await request;
      if (error || !Array.isArray(data)) return null;
      if (!data.length) return paginateParticipants(participants, query);
      for (const row of data) {
        const participant = parseManagedParticipant(row);
        if (!participant || (cursor !== null && participant.id <= cursor)) return null;
        participants.push(participant);
        cursor = participant.id;
      }
      if (participants.length > 10000) return null;
    }
    return null;
  } catch {
    return null;
  }
}
