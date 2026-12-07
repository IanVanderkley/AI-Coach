"use server";

import { notFound, redirect } from "next/navigation";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID, parseRegistration } from "@/lib/events/registration";

// Every mutation independently verifies the current administrator. The page guard
// alone is not enough: Server Actions are also directly callable endpoints.
async function requireAdministrator() {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
}

export async function changeEventStatus(form: FormData) {
  await requireAdministrator();
  const state = form.get("state");
  if (state !== "open" && state !== "closed") redirect("/admin/event?status=invalid");
  let saved = false;
  try {
    const { data, error } = await createAdminClient()
      .from("competition_events")
      .update({ is_open: state === "open" })
      .eq("id", EVENT_ID)
      .select("id")
      .single();
    saved = !error && data?.id === EVENT_ID;
  } catch {
    // Never expose database details to the browser.
  }
  redirect(saved ? "/admin/event?status=updated" : "/admin/event?status=error");
}

export async function registerParticipant(form: FormData) {
  await requireAdministrator();
  const registration = parseRegistration(form);
  if (!registration) redirect("/admin/event/register?status=invalid");
  let status = "error";
  try {
    const { data, error } = await createAdminClient().rpc(
      "register_competition_participant",
      {
        p_id: registration.id,
        p_first_name: registration.firstName,
        p_last_initial: registration.lastInitial,
        p_email: registration.email,
        p_consent: true,
      },
    );
    if (!error && data === registration.id) status = "registered";
    else if (error?.code === "P0001") status = "closed";
  } catch {
    // Contact information must not appear in logs or error responses.
  }
  if (status === "registered") redirect(`/admin/event/play/${registration.id}`);
  redirect(`/admin/event/register?status=${status}`);
}
