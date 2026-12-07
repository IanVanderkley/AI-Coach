import { notFound } from "next/navigation";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { LeaderboardDisplay } from "./display";

export const dynamic = "force-dynamic";

export default async function EventLeaderboardPage() {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
  return <LeaderboardDisplay />;
}
