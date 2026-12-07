import Link from "next/link";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/play/navbar";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { formatLeaderboardTime } from "@/lib/events/local-leaderboard";
import {
  FILTERS,
  parseParticipantQuery,
  participantPageHref,
  type ParticipantFilter,
} from "@/lib/events/participant-management";
import { loadManagedParticipants } from "@/lib/events/participant-management-server";
import { ContactControl } from "./contact-control";
import { RemovalControl, CleanupControl } from "./moderation-controls";
import styles from "./participants.module.css";

export const dynamic = "force-dynamic";
const labels: Record<ParticipantFilter, string> = {
  all: "All participants",
  unstarted: "Not started",
  "in-progress": "In progress",
  completed: "All attempts completed",
  "online-only": "Online only",
};
const outcomes = {
  active: "Reserved / active",
  won: "Won",
  lost: "Mine hit",
  abandoned: "Forfeited",
} as const;

export default async function ParticipantsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
  const params = await searchParams;
  const query = parseParticipantQuery(params);
  const notice =
    params.moderation === "removed"
      ? "Participant removed."
      : params.moderation === "cleaned"
        ? "Event contact records removed."
        : params.moderation === "blocked"
          ? "Close registration and finish or remove active attempts before clearing contacts."
          : params.moderation === "error"
            ? "Request unavailable. Refresh and check the records before retrying."
            : null;
  const data = await loadManagedParticipants(query);
  return (
    <>
      <Navbar />
      <main className={`page-shell ${styles.page}`} id="main-content">
        <header>
          <p className="eyebrow">EMERGEX 2026 · ADMINISTRATION</p>
          <h1>
            Participants<span className="title-period">.</span>
          </h1>
          <Link href="/admin/event">Return to event administration</Link>
        </header>
        <form className={styles.filters} action="/admin/event/participants" method="get">
          <label>
            Search by name or last initial
            <input
              name="q"
              defaultValue={query.q}
              maxLength={80}
              placeholder="e.g. Alex B"
            />
          </label>
          <label>
            Status
            <select name="filter" defaultValue={query.filter}>
              {FILTERS.map((filter) => (
                <option value={filter} key={filter}>
                  {labels[filter]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Search</button>
          <Link href="/admin/event/participants">Clear filters</Link>
        </form>
        {notice && <p role="status">{notice}</p>}
        {!data ? (
          <p role="alert">
            Participant records are unavailable. Refresh before continuing.
          </p>
        ) : (
          <>
            <p className={styles.hint}>
              {data.matched} matching · {data.total} total registrations · Supervised
              attempts only
            </p>
            {data.participants.length === 0 ? (
              <p>No matching participants.</p>
            ) : (
              <section className={styles.records} aria-label="Participants">
                {data.participants.map((participant) => (
                  <article className={styles.card} key={participant.id}>
                    <div className={styles.row}>
                      <div>
                        <h2>{participant.displayName}</h2>
                        <p className={styles.hint}>
                          Registered{" "}
                          {new Date(participant.registeredAt)
                            .toISOString()
                            .replace("T", " ")
                            .slice(0, 16)}{" "}
                          UTC
                        </p>
                      </div>
                      <span>{labels[participant.status]}</span>
                      <div>
                        <span className={styles.hint}>Attempts left</span>
                        <strong>
                          {participant.remaining === null
                            ? "—"
                            : `${participant.remaining} / 3`}
                        </strong>
                      </div>
                      <div>
                        <span className={styles.hint}>Best clear</span>
                        <strong>
                          {participant.bestMs === null
                            ? "—"
                            : formatLeaderboardTime(participant.bestMs)}
                        </strong>
                      </div>
                      {participant.status !== "online-only" && (
                        <Link
                          className={styles.button}
                          href={`/admin/event/play/${participant.id}`}
                          prefetch={false}
                        >
                          Open station
                        </Link>
                      )}
                    </div>
                    {participant.status === "online-only" ? (
                      <p className={styles.hint}>
                        Online competition history is not shown here.
                      </p>
                    ) : (
                      <details>
                        <summary>
                          View attempt history
                          {participant.attempts.some((a) => a.status === "active")
                            ? " · Active reservation"
                            : ""}
                        </summary>
                        <ol className={styles.history}>
                          {Array.from({ length: 3 }, (_, index) => {
                            const attempt = participant.attempts[index];
                            return (
                              <li key={index}>
                                <span>Attempt {index + 1}</span>
                                <strong>
                                  {attempt ? outcomes[attempt.status] : "Available"}
                                </strong>
                                <span>
                                  {attempt?.durationMs != null
                                    ? formatLeaderboardTime(attempt.durationMs)
                                    : "—"}
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      </details>
                    )}
                    <ContactControl participantId={participant.id} />
                    <RemovalControl
                      participantId={participant.id}
                      displayName={participant.displayName}
                    />
                  </article>
                ))}
              </section>
            )}
            <nav className={styles.pagination} aria-label="Participant pages">
              {data.page > 1 && (
                <Link href={participantPageHref(query, data.page - 1)} prefetch={false}>
                  Previous
                </Link>
              )}
              <span>
                Page {data.page} of {data.pageCount}
              </span>
              {data.page < data.pageCount && (
                <Link href={participantPageHref(query, data.page + 1)} prefetch={false}>
                  Next
                </Link>
              )}
            </nav>
          </>
        )}
        <p className={styles.hint}>
          Reveal contact details privately, only when needed to contact the prize winner.
        </p>
        {data && <CleanupControl />}
      </main>
    </>
  );
}
