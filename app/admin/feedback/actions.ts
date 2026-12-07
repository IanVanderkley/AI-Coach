"use server";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseTriage } from "@/lib/feedback/validation";
export async function updateFeedback(form: FormData) {
  if (!(await getVerifiedAdministrator())) notFound();
  const input = parseTriage(form.get("id"), form.get("status"), form.get("priority"));
  if (!input) redirect("/admin/feedback?notice=invalid");
  let ok = false;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("player_feedback")
      .update({
        status: input.status,
        priority: input.priority,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.id)
      .select("id")
      .maybeSingle();
    ok = !error && data?.id === input.id;
  } catch {
    /* Return a generic failure without private content. */
  }
  revalidatePath("/admin/feedback");
  redirect(`/admin/feedback?notice=${ok ? "updated" : "failed"}`);
}
export async function removeFeedback(form: FormData) {
  if (!(await getVerifiedAdministrator())) notFound();
  const input = parseTriage(form.get("id"), "new", "medium");
  if (!input || form.get("confirm") !== "DELETE")
    redirect("/admin/feedback?notice=invalid");
  let ok = false;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("player_feedback")
      .delete()
      .eq("id", input.id)
      .select("id")
      .maybeSingle();
    ok = !error && data?.id === input.id;
  } catch {
    /* No private content in errors. */
  }
  revalidatePath("/admin/feedback");
  redirect(`/admin/feedback?notice=${ok ? "removed" : "failed"}`);
}
