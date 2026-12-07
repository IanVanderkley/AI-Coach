"use server";

import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID } from "@/lib/events/registration";
import {
  parseContactParticipantId,
  parseContactRow,
  type ContactResult,
} from "@/lib/events/contact-access";

// Server actions are independently callable. Authorize every reveal, not just page loads.
export async function revealParticipantContact(value: unknown): Promise<ContactResult> {
  try {
    if (!(await getVerifiedAdministrator())) return { status: "unavailable" };
    const participantId = parseContactParticipantId(value);
    if (!participantId) return { status: "unavailable" };
    const admin = createAdminClient();
    // Check membership before touching the separate private table. The registration
    // service cannot change participant event membership.
    const participant = await admin
      .from("competition_participants")
      .select("id")
      .eq("event_id", EVENT_ID)
      .eq("id", participantId)
      .maybeSingle();
    if (participant.error || participant.data?.id !== participantId)
      return { status: "unavailable" };
    const contact = await admin
      .from("competition_participant_contacts")
      .select("email")
      .eq("participant_id", participantId)
      .maybeSingle();
    if (contact.error) return { status: "unavailable" };
    return parseContactRow(contact.data);
  } catch {
    // Never send raw database errors or contact details to logs.
    return { status: "unavailable" };
  }
}
