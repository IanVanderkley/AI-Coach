import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { loadLocalLeaderboard } from "@/lib/events/local-leaderboard-server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  // Protect the polling endpoint independently of the display page.
  if (!(await getVerifiedAdministrator().catch(() => null))) {
    return Response.json({ error: "Not available" }, { status: 404, headers });
  }
  const snapshot = await loadLocalLeaderboard();
  if (!snapshot)
    return Response.json({ error: "Leaderboard unavailable" }, { status: 503, headers });
  return Response.json(snapshot, { headers });
}
