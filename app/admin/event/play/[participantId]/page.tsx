import Link from "next/link";
import { notFound } from "next/navigation";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { isEventId } from "@/lib/events/gameplay";
import { loadEventGame } from "@/lib/events/gameplay-server";
import { EventBoard } from "./event-board";

export const dynamic = "force-dynamic";

export default async function EventPlayPage({
  params,
}: {
  params: Promise<{ participantId: string }>;
}) {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
  const { participantId } = await params;
  if (!isEventId(participantId)) notFound();
  const game = await loadEventGame(participantId).catch(() => null);
  if (!game)
    return (
      <main className="page-shell">
        <h1>Game unavailable</h1>
        <p>Check the participant and refresh.</p>
        <Link href="/admin/event">Return to event</Link>
      </main>
    );
  return (
    <main className="page-shell" id="main-content">
      <EventBoard key={participantId} initialGame={game} />
    </main>
  );
}
