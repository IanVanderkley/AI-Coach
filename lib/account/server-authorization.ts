import { createClient } from "@/lib/supabase/sever";
import { isAdministrator } from "@/lib/account/roles";

// A fresh Auth-server lookup, not a browser-supplied role or a cached JWT,
// is authoritative for access to administration.
export async function getVerifiedAdministrator() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  return !error && user && isAdministrator(user) ? user : null;
}
