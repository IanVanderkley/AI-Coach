import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";

// The regular guest sign-in experience remains available. All Ranked game
// endpoints independently enforce authentication and reject administrators.
export default async function RankedLayout({ children }: { children: ReactNode }) {
  const administrator = await getVerifiedAdministrator().catch(() => null);
  if (administrator) redirect("/admin");
  return children;
}
