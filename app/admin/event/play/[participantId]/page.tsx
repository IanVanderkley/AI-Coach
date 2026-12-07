import Link from "next/link";
import { notFound } from "next/navigation";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { loadLocalStation } from "@/lib/events/local-station-server";
import { CompetitionStation } from "./station";

export const dynamic = "force-dynamic";
export default async function CompetitionPage({
  params,
}: {
  params: Promise<{ participantId: string }>;
}) {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
  const { participantId } = await params;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(participantId)
  )
    notFound();
  const snapshot = await loadLocalStation(participantId.toLowerCase());
  if (!snapshot)
    return (
      <main className="page-shell">
        <h1>Competition station unavailable</h1>
        <p>Check the participant and database connection before continuing.</p>
        <Link href="/admin/event">Return to event administration</Link>
      </main>
    );
  return <CompetitionStation key={snapshot.participantId} snapshot={snapshot} />;
}
