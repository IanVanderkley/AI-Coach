"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MinesweeperBoard } from "@/components/play/minesweeper-board";
import { DIFFICULTY_SETTINGS } from "@/lib/game-settings";
import type { CompetitionBoardResult } from "@/lib/events/local-competition-clock";
import { formatLeaderboardTime } from "@/lib/events/local-leaderboard";
import type { LocalAttemptReceipt } from "@/lib/events/local-attempts";
import {
  bestStationTime,
  pendingResultKey,
  readPendingResult,
  type PendingResult,
  type StationSnapshot,
} from "@/lib/events/local-station";
import { finishLocalAttempt, reserveLocalAttempt } from "../../local-attempt-actions";
import styles from "./station.module.css";

export function CompetitionStation({ snapshot }: { snapshot: StationSnapshot }) {
  const initialAttempts = useRef(snapshot.attempts);
  const [attempts, setAttempts] = useState(initialAttempts.current);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [uncertainStart, setUncertainStart] = useState(false);
  const requestRef = useRef<{
    participantId: string;
    requestId: string;
    previousAttemptNo: number;
  } | null>(null);
  const busyRef = useRef(false);
  const mountedBoardRef = useRef<string | null>(null);
  const active = attempts.find((a) => a.status === "active");
  const best = bestStationTime(attempts);
  const remaining = snapshot.limit - attempts.length;
  const last = attempts.at(-1);
  const locked = !!active || busy || !!pending || uncertainStart;

  useEffect(() => {
    // Recovery is for a submitted result only, never a new board for an old slot.
    try {
      for (const attempt of initialAttempts.current) {
        if (attempt.status === "active")
          setPending(readPendingResult(window.sessionStorage, attempt));
        else
          window.sessionStorage.removeItem(
            pendingResultKey(attempt.participantId, attempt.id),
          );
      }
    } catch {
      /* In-memory retry still works if storage is unavailable. */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!locked) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [locked]);

  useEffect(() => {
    // Back/forward cache must not resurrect a stale live board.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  function updateReceipt(receipt: LocalAttemptReceipt) {
    setAttempts((old) =>
      [...old.filter((a) => a.id !== receipt.id), receipt].sort(
        (a, b) => a.attemptNo - b.attemptNo,
      ),
    );
  }

  async function start() {
    if (
      !ready ||
      busyRef.current ||
      active ||
      pending ||
      !snapshot.isOpen ||
      snapshot.onlineOnly ||
      remaining <= 0
    )
      return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      // Only this mounted station retains the request. Other tabs get distinct IDs.
      const request = requestRef.current ?? {
        participantId: snapshot.participantId,
        requestId: crypto.randomUUID(),
        previousAttemptNo: attempts.length,
      };
      requestRef.current = request;
      setUncertainStart(true);
      const result = await reserveLocalAttempt(request);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      updateReceipt(result.attempt);
      requestRef.current = null;
      setUncertainStart(false);
      if (result.attempt.status === "active") {
        mountedBoardRef.current = result.attempt.id;
        setBoardId(result.attempt.id);
      }
    } catch {
      setError(
        "Reservation could not be confirmed. Retry this request or reload to inspect the saved state.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function submit(result: PendingResult) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setPending(result);
    mountedBoardRef.current = null;
    setBoardId(null);
    const key = pendingResultKey(result.participantId, result.attemptId);
    try {
      window.sessionStorage.setItem(key, JSON.stringify(result));
    } catch {
      /* Keep the pending result in memory. */
    }
    try {
      const response = await finishLocalAttempt(result);
      if (!response.ok) {
        setError(response.error);
        return;
      }
      updateReceipt(response.attempt);
      setPending(null);
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        /* A stale retry is harmless. */
      }
    } catch {
      setError("Result submission could not be confirmed. Retry the same result.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function complete(result: CompetitionBoardResult) {
    const id = mountedBoardRef.current;
    if (!id || busyRef.current) return;
    void submit({
      participantId: snapshot.participantId,
      attemptId: id,
      status: result.outcome,
      durationMs: result.outcome === "won" ? result.durationMs : null,
    });
  }

  function abandon() {
    if (!active || pending || busyRef.current) return;
    if (
      !window.confirm(
        "Staff confirmation: end this attempt permanently? This uses one of the participant's three attempts. Make sure no other tab is playing it.",
      )
    )
      return;
    void submit({
      participantId: snapshot.participantId,
      attemptId: active.id,
      status: "abandoned",
      durationMs: null,
    });
  }

  return (
    <main
      className={`page-shell practice-page ${styles.station}`}
      data-difficulty="beginner"
      id="main-content"
    >
      <header className={styles.heading}>
        <div>
          <p className="eyebrow">EMERGEX 2026 · FASTEST CLEAR CHALLENGE</p>
          <h1>{snapshot.displayName}</h1>
          <p>Beginner · 9 × 9 · 10 mines</p>
          <Link
            className={styles.secondary}
            href="/admin/event/leaderboard"
            prefetch={false}
            target="_blank"
            rel="noopener noreferrer"
          >
            Event leaderboard (new tab)
          </Link>
        </div>
        <div className={styles.best}>
          <span>Best saved clear</span>
          <strong>{best === null ? "—" : formatLeaderboardTime(best)}</strong>
        </div>
      </header>
      <section className={styles.slots} aria-label="Competition attempts">
        {Array.from({ length: snapshot.limit }, (_, index) => {
          const attempt = attempts[index];
          const label = !attempt
            ? "Available"
            : attempt.status === "active"
              ? "Reserved"
              : attempt.status === "won"
                ? formatLeaderboardTime(attempt.durationMs!)
                : attempt.status === "lost"
                  ? "Mine hit"
                  : "Forfeited";
          return (
            <div
              className={styles.slot}
              data-status={attempt?.status ?? "available"}
              key={index}
            >
              <span>Attempt {index + 1}</span>
              <strong>{label}</strong>
            </div>
          );
        })}
      </section>
      <p className={styles.remaining}>
        <strong>
          {remaining} {remaining === 1 ? "attempt" : "attempts"} remaining
        </strong>
        <span>Best of {snapshot.limit} · Supervised local scores</span>
      </p>
      {boardId && active?.id === boardId && (
        <section className={styles.board}>
          <MinesweeperBoard
            key={boardId}
            settings={DIFFICULTY_SETTINGS.beginner}
            competition={{ onComplete: complete }}
          />
          <p className={styles.hint}>
            Left-click to reveal · Right-click to flag · Click a numbered cell to chord
            when its flags match.
          </p>
        </section>
      )}
      <section className={styles.panel} aria-label="Competition status">
        {!ready ? (
          <p role="status">Checking for an unsaved result…</p>
        ) : pending ? (
          <>
            <h2>
              {pending.status === "won"
                ? "Board cleared!"
                : pending.status === "lost"
                  ? "Attempt ended"
                  : "Attempt forfeited"}
            </h2>
            {pending.durationMs !== null && (
              <p className={styles.resultTime}>
                {formatLeaderboardTime(pending.durationMs)}
              </p>
            )}
            <p role="status">
              {busy ? "Saving result…" : "Result not confirmed. Retry before continuing."}
            </p>
            {!busy && (
              <button className={styles.primary} onClick={() => void submit(pending)}>
                Retry result submission
              </button>
            )}
          </>
        ) : boardId ? (
          <>
            <p role="status">
              Attempt {active?.attemptNo} in progress. The timer starts on the first
              reveal.
            </p>
            <button className={styles.secondary} disabled={busy} onClick={abandon}>
              Staff: abandon attempt
            </button>
          </>
        ) : active ? (
          <>
            <h2>Interrupted or already active attempt</h2>
            <p>
              No fresh board can be opened for this reservation. If another tab is
              playing, return to that tab. Otherwise staff can forfeit this attempt.
            </p>
            <button className={styles.secondary} disabled={busy} onClick={abandon}>
              Staff: forfeit interrupted attempt
            </button>
          </>
        ) : snapshot.onlineOnly ? (
          <p>
            This participant is registered for online play and cannot use supervised
            attempts.
          </p>
        ) : (
          <>
            <h2>
              {attempts.length === 0
                ? "Ready to compete?"
                : remaining === 0
                  ? "All attempts completed"
                  : "Ready for another attempt?"}
            </h2>
            {attempts.length > 0 && (
              <p role="status">
                Last saved result:{" "}
                {last?.status === "won" && last.durationMs !== null
                  ? `Victory — ${formatLeaderboardTime(last.durationMs)}`
                  : last?.status === "lost"
                    ? "Mine hit"
                    : "Forfeited"}
                .
              </p>
            )}
            {!snapshot.isOpen ? (
              <p>The event is closed. New attempts are unavailable.</p>
            ) : (
              remaining > 0 && (
                <button
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => void start()}
                >
                  {busy
                    ? "Reserving…"
                    : uncertainStart
                      ? "Retry reservation"
                      : `Start attempt ${attempts.length + 1}`}
                </button>
              )
            )}
          </>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {!boardId && !busy && (uncertainStart || active) && (
          <button className={styles.secondary} onClick={() => window.location.reload()}>
            Reload saved state
          </button>
        )}
        {!locked && ready && (
          <Link
            className={styles.secondary}
            href="/admin/event/leaderboard"
            prefetch={false}
          >
            Return to leaderboard
          </Link>
        )}
      </section>
      <p className={styles.hint}>
        Staff-operated station. Do not reload, close or switch participants during play.
        An interrupted board cannot be restarted for free.
      </p>
    </main>
  );
}
