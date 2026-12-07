"use server";

import { notFound, redirect } from "next/navigation";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseContactParticipantId } from "@/lib/events/contact-access";

const destination = "/admin/event/participants?moderation=";

async function requireAdministrator() {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
}

export async function removeParticipant(form: FormData) {
  await requireAdministrator();
  const id = parseContactParticipantId(form.get("participantId"));
  if (!id || form.get("confirmation") !== "REMOVE") redirect(destination + "error");
  let result = "error";
  try {
    const { data, error } = await createAdminClient().rpc("remove_emergex_participant", {
      p_id: id,
    });
    if (!error && data === true) result = "removed";
  } catch {
    // Do not expose privileged database errors or participant data.
  }
  redirect(destination + result);
}

export async function clearEventContacts(form: FormData) {
  await requireAdministrator();
  if (form.get("confirmation") !== "DELETE CONTACTS") redirect(destination + "error");
  let result = "error";
  try {
    const { data, error } = await createAdminClient().rpc("clear_emergex_contacts");
    if (!error && Number.isSafeInteger(data) && data >= 0) result = "cleaned";
    else if (error?.code === "P0001") result = "blocked";
  } catch {
    // Never expose raw database errors or contact information.
  }
  redirect(destination + result);
}
