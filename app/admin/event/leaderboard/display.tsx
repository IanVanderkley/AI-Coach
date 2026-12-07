"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  formatLeaderboardTime,
  type LeaderboardSnapshot,
} from "@/lib/events/local-leaderboard";
import styles from "./leaderboard.module.css";

export function LeaderboardDisplay() {
  const [snapshot, setSnapshot] = useState<LeaderboardSnapshot | null>(null);
  const [status, setStatus] = useState<"loading" | "live" | "stale" | "denied">(
    "loading",
  );
  const [fullscreenError, setFullscreenError] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const display = useRef<HTMLElement>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let request: AbortController | undefined;
    async function refresh() {
      if (stopped) return;
      request = new AbortController();
      const deadline = setTimeout(() => request?.abort(), 8000);
      try {
        const response = await fetch("/api/admin/event/leaderboard", {
          cache: "no-store",
          signal: request.signal,
        });
        if (stopped) return;
        if ([401, 403, 404].includes(response.status)) {
          setSnapshot(null);
          setStatus("denied");
          return;
        }
        if (!response.ok) throw new Error("Refresh failed");
        const next: LeaderboardSnapshot = await response.json();
        if (stopped) return;
        setSnapshot(next);
        setStatus("live");
      } catch {
        if (!stopped) setStatus("stale");
      } finally {
        clearTimeout(deadline);
        // No overlapping requests. Schedule only after the current request settles.
        if (!stopped) timer = setTimeout(refresh, 5000);
      }
    }
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
      request?.abort();
    };
  }, []);

  useEffect(() => {
    const updateFullscreen = () =>
      setFullscreen(document.fullscreenElement === display.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    updateFullscreen();
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === display.current) await document.exitFullscreen();
      else if (display.current) await display.current.requestFullscreen();
      setFullscreenError(false);
    } catch {
      setFullscreenError(true);
    }
  }

  const entries = snapshot?.entries ?? [];
  return (
    <main ref={display} className={styles.display} id="main-content">
      <header className={styles.header}>
        <p className={styles.brand}>EMERGEX 2026 · MINDSWEEPER COACH</p>
        <h1>
          Fastest Clear<span>.</span>
        </h1>
        <p>Beginner · 9 × 9 · 10 mines · Best of three attempts</p>
        <p className={styles.prize}>$50 CAD first-place prize</p>
        <div className={styles.challengeAction}>
          {status === "live" && snapshot?.isOpen ? (
            <Link
              className={styles.playChallenge}
              href="/admin/event/register"
              prefetch={false}
            >
              Play the Challenge
            </Link>
          ) : (
            <p className={styles.note}>
              {status === "live"
                ? "Registration is closed."
                : "Registration availability is being checked."}
            </p>
          )}
        </div>
      </header>
      <div className={styles.status} data-state={status} role="status">
        {status === "live"
          ? snapshot?.isOpen
            ? "Live · Event open"
            : "Live · Event closed"
          : status === "loading"
            ? "Loading leaderboard…"
            : status === "denied"
              ? "Administrator access required"
              : "Connection interrupted · Waiting for refresh"}
        {snapshot && (
          <span>Last updated {new Date(snapshot.updatedAt).toLocaleTimeString()}</span>
        )}
      </div>
      {status === "denied" ? (
        <p className={styles.empty}>Sign in as an administrator to view scores.</p>
      ) : snapshot ? (
        entries.length ? (
          <>
            <section className={styles.podium} aria-label="Top three ranks">
              {[2, 1, 3].map((rank) => {
                const group = entries.filter((entry) => entry.rank === rank);
                return (
                  <div className={styles.podiumCard} data-rank={rank} key={rank}>
                    <span className={styles.rank}>#{rank}</span>
                    {group.length ? (
                      <>
                        <strong>{formatLeaderboardTime(group[0].durationMs)}</strong>
                        {group.map((entry, index) => (
                          <span key={index} className={styles.name}>
                            {entry.displayName}
                          </span>
                        ))}
                      </>
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                );
              })}
            </section>
            <section className={styles.table} aria-label="Competition rankings">
              <div className={styles.tableHeader}>
                <span>Rank</span>
                <span>Participant</span>
                <span>Best clear</span>
              </div>
              {entries.map((entry, index) => (
                <div className={styles.tableRow} key={index} data-rank={entry.rank}>
                  <span>#{entry.rank}</span>
                  <strong className={styles.name}>{entry.displayName}</strong>
                  <strong>{formatLeaderboardTime(entry.durationMs)}</strong>
                </div>
              ))}
            </section>
            <p className={styles.note}>
              Top 10 ranks · {snapshot.rankedCount} ranked participants · Exact ties share
              a rank
            </p>
          </>
        ) : (
          <p className={styles.empty}>
            No successful clears yet. Who will set the first time?
          </p>
        )
      ) : (
        <p className={styles.empty}>Waiting for confirmed leaderboard data.</p>
      )}
      <footer className={styles.controls}>
        <button type="button" onClick={() => void toggleFullscreen()}>
          {fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        </button>
        {fullscreenError && (
          <span role="status">
            Fullscreen unavailable. Try your browser's fullscreen mode.
          </span>
        )}
      </footer>
    </main>
  );
}
