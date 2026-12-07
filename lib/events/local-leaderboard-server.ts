import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID } from "@/lib/events/registration";
import {
  parseLeaderboardParticipant,
  rankLeaderboard,
  type LeaderboardSnapshot,
} from "@/lib/events/local-leaderboard";

// The route checks fresh administrator identity before calling this loader.
// Keyset pagination avoids silently dropping scores at the Data API row limit.
export async function loadLocalLeaderboard(): Promise<LeaderboardSnapshot | null> {
  try {
    const admin = createAdminClient();
    const event = await admin
      .from("competition_events")
      .select("is_open")
      .eq("id", EVENT_ID)
      .single();
    if (event.error || typeof event.data?.is_open !== "boolean") return null;
    const clears: NonNullable<ReturnType<typeof parseLeaderboardParticipant>>[] = [];
    let cursor: string | null = null;
    // More than 10,000 ranked participants is outside this booth's operating scope.
    // Fail rather than presenting an incomplete leaderboard as authoritative.
    for (let page = 0; page <= 100; page++) {
      let query = admin
        .from("competition_participants")
        .select(
          "id, first_name, last_initial, competition_local_attempts!inner(status, duration_ms)",
        )
        .eq("event_id", EVENT_ID)
        .eq("gameplay_mode", "supervised_local")
        .not("leaderboard_consent_at", "is", null)
        .eq("competition_local_attempts.status", "won")
        .order("id", { ascending: true })
        .limit(100);
      if (cursor) query = query.gt("id", cursor);
      const { data, error } = await query;
      if (error || !Array.isArray(data)) return null;
      if (!data.length)
        return {
          ...rankLeaderboard(clears),
          isOpen: event.data.is_open,
          updatedAt: new Date().toISOString(),
        };
      for (const row of data) {
        const clear = parseLeaderboardParticipant(row);
        if (!clear || (cursor !== null && clear.id <= cursor)) return null;
        clears.push(clear);
        cursor = clear.id;
      }
      if (clears.length > 10000) return null;
    }
    return null;
  } catch {
    return null;
  }
}
