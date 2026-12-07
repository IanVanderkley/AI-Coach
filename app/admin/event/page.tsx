import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/play/navbar";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID } from "@/lib/events/registration";
import { changeEventStatus, registerParticipant } from "./actions";
import styles from "./event.module.css";

export const dynamic = "force-dynamic";
const notices: Record<string, string> = {
  registered: "Participant registered successfully.",
  updated: "Event status updated.",
  invalid:
    "Enter an appropriate name and check the registration fields and leaderboard consent.",
  closed: "Registration is closed.",
  error: "The request could not be saved. Refresh before retrying.",
};

async function loadEvent() {
  try {
    const admin = createAdminClient();
    const [event, participants] = await Promise.all([
      admin
        .from("competition_events")
        .select("id, title, is_open, attempt_limit")
        .eq("id", EVENT_ID)
        .single(),
      admin
        .from("competition_participants")
        .select("id, first_name, last_initial", { count: "exact" })
        .eq("event_id", EVENT_ID)
        .order("registered_at", { ascending: false })
        .limit(30),
    ]);
    if (event.error || !event.data || participants.error) return null;
    return {
      event: event.data,
      participants: participants.data ?? [],
      count: participants.count ?? 0,
    };
  } catch {
    return null;
  }
}

export default async function EventPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
  const { status } = await searchParams;
  const data = await loadEvent();
  const notice =
    typeof status === "string" && Object.hasOwn(notices, status) ? notices[status] : null;
  return (
    <>
      <Navbar />
      <main className="page-shell" id="main-content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">MINDSWEEPER ADMINISTRATION</p>
            <h1>
              EmergEx 2026<span className="title-period">.</span>
            </h1>
          </div>
        </div>
        <Link href="/admin">Return to Administration</Link>
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
        {!data ? (
          <section className={styles.panel}>
            <h2>Event unavailable</h2>
            <p>Check database configuration and refresh this page.</p>
          </section>
        ) : (
          <>
            <section className={styles.panel}>
              <h2>Fastest Clear Challenge</h2>
              <Link href="/admin/event/leaderboard" prefetch={false}>
                Open live competition leaderboard
              </Link>
              <p>
                Beginner · 9 × 9 · 10 mines · {data.event.attempt_limit} attempts per
                participant
              </p>
              <p>
                Registration: <strong>{data.event.is_open ? "Open" : "Closed"}</strong>
              </p>
              <form action={changeEventStatus}>
                <button
                  className={styles.button}
                  name="state"
                  value={data.event.is_open ? "closed" : "open"}
                >
                  {data.event.is_open ? "Close registration" : "Open registration"}
                </button>
              </form>
            </section>
            <section className={styles.panel}>
              <h2>Register participant</h2>
              <p className={styles.hint}>
                Use an appropriate first name and last initial for the public display.
              </p>
              {data.event.is_open ? (
                <form className={styles.form} action={registerParticipant}>
                  <input type="hidden" name="registrationId" value={randomUUID()} />
                  <div className={styles.names}>
                    <label>
                      First name
                      <input
                        name="firstName"
                        required
                        maxLength={80}
                        autoComplete="off"
                      />
                    </label>
                    <label>
                      Last initial
                      <input
                        name="lastInitial"
                        required
                        maxLength={4}
                        autoComplete="off"
                      />
                    </label>
                  </div>
                  <label>
                    Email (optional)
                    <input name="email" type="email" maxLength={254} autoComplete="off" />
                  </label>
                  <p className={styles.hint}>
                    Providing an email allows us to contact you if you win the $50 CAD
                    first-place prize. Never shown on the leaderboard. Contact records
                    will be removed after the prize is distributed.
                  </p>
                  <label className={styles.consent}>
                    <input type="checkbox" name="consent" required />I agree to have my
                    first name, last initial and score displayed on the event leaderboard.
                  </label>
                  <button className={styles.button} type="submit">
                    Register participant
                  </button>
                </form>
              ) : (
                <p>Open registration to add participants.</p>
              )}
              <p className={styles.hint}>
                Staff-operated registration and supervised gameplay. Open a participant's
                station when they are ready to compete.
              </p>
            </section>
            <section className={styles.panel}>
              <h2>Participants ({data.count})</h2>
              <Link href="/admin/event/participants" prefetch={false}>
                Manage all participants
              </Link>
              <p className={styles.hint}>
                Most recent 30 registrations. Contact information is not loaded here.
              </p>
              {data.participants.length ? (
                <ul className={styles.participants}>
                  {data.participants.map((p) => (
                    <li key={p.id}>
                      {p.first_name} {p.last_initial}.{" "}
                      <Link href={`/admin/event/play/${p.id}`} prefetch={false}>
                        Open competition station
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No participants registered yet.</p>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
