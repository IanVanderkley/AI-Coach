"use client";

import Link from "next/link";
import { Flag, Timer, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  formatEventTime,
  type EventGame,
  type GameResult,
  type MoveAction,
} from "@/lib/events/gameplay";
import { moveEventGame, startEventGame } from "./actions";
import styles from "./play.module.css";

export function EventBoard({ initialGame }: { initialGame: EventGame }) {
  const [game, setGame] = useState(initialGame);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"reveal" | "flag">("reveal");
  const [now, setNow] = useState(0);
  const busy = useRef(false);
  const attempt = game.attempt;
  const active = attempt?.status === "active";
  const used = attempt?.attemptNo ?? 0;
  const blocked = pending || Boolean(error);
  const revealed = new Map(attempt?.revealed.map((c) => [c.index, c.adjacentMines]));
  const flags = new Set(attempt?.flagged);

  useEffect(() => {
    if (!active || !attempt?.startedAt) return;
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 50);
    return () => window.clearInterval(timer);
  }, [active, attempt?.startedAt]);

  // A failed request may already have committed. Require a fresh read rather
  // than automatically retrying a move or consuming another attempt.
  async function run(operation: () => Promise<GameResult>) {
    if (busy.current || error) return;
    busy.current = true;
    setPending(true);
    try {
      const result = await operation();
      if (result.ok) setGame(result.game);
      else setError(result.error);
    } catch {
      setError("Connection interrupted. Refresh to recover the saved game.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  function move(action: MoveAction, cell: number | null) {
    if (!attempt || !active || blocked) return;
    void run(async () => {
      const result = await moveEventGame(game.participantId, {
        id: attempt.id,
        revision: attempt.revision,
        action,
        cell,
      });
      if (!result.ok) return result;
      const next = result.attempt;
      const bestMs =
        next.status === "won" && next.durationMs !== null
          ? Math.min(game.bestMs ?? Infinity, next.durationMs)
          : game.bestMs;
      return { ok: true, game: { ...game, attempt: next, bestMs } };
    });
  }
  function start() {
    if (blocked || active || !game.open || used >= 3) return;
    setMode("reveal");
    void run(() => startEventGame(game.participantId, used));
  }
  const displayTime =
    attempt?.durationMs != null
      ? formatEventTime(attempt.durationMs)
      : active
        ? formatEventTime(
            attempt?.startedAt && now ? now - Date.parse(attempt.startedAt) : 0,
          )
        : "—";
  const status = !attempt
    ? "Ready to start"
    : attempt.status === "won"
      ? "Board cleared!"
      : attempt.status === "lost"
        ? "Mine hit — attempt complete"
        : attempt.status === "abandoned"
          ? "Attempt abandoned"
          : attempt.startedAt
            ? "Game in progress"
            : "Select your first cell";

  return (
    <div className={styles.shell}>
      <div className={styles.heading}>
        <p className="eyebrow">EMERGEX 2026 · STAFF-OPERATED</p>
        <h1>
          Fastest Clear Challenge<span className="title-period">.</span>
        </h1>
        <p>
          Playing as <strong>{game.participantName}</strong>
        </p>
      </div>
      <div className={styles.stats}>
        <div>
          <Timer size={20} aria-hidden="true" />
          <span>Time {active ? "(live)" : ""}</span>
          <strong>{displayTime}</strong>
        </div>
        <div>
          <Flag size={20} aria-hidden="true" />
          <span>Flags left</span>
          <strong>{10 - flags.size}</strong>
        </div>
        <div>
          <Trophy size={20} aria-hidden="true" />
          <span>Best clear</span>
          <strong>{game.bestMs === null ? "—" : formatEventTime(game.bestMs)}</strong>
        </div>
      </div>
      <section className={styles.station}>
        <div className={styles.info}>
          <span role="status">{status}</span>
          <span>
            Attempt {used} / 3 · {3 - used} unused
          </span>
        </div>
        <div className={styles.controls}>
          <button
            type="button"
            aria-pressed={mode === "reveal"}
            disabled={!active || blocked}
            onClick={() => setMode("reveal")}
          >
            Reveal
          </button>
          <button
            type="button"
            aria-pressed={mode === "flag"}
            disabled={!active || blocked}
            onClick={() => setMode("flag")}
          >
            Flag
          </button>
          <span>Right-click to flag. Select a revealed number to chord.</span>
        </div>
        <div
          className={styles.board}
          role="group"
          aria-label="Beginner Minesweeper board"
          aria-busy={pending}
        >
          {Array.from({ length: 81 }, (_, index) => {
            const number = revealed.get(index);
            const flag = flags.has(index);
            const label = `Row ${Math.floor(index / 9) + 1}, column ${(index % 9) + 1}: ${number !== undefined ? (number === 0 ? "empty" : `${number} adjacent mines`) : flag ? "flagged" : "covered"}`;
            return (
              <button
                key={index}
                type="button"
                className={styles.cell}
                data-revealed={number !== undefined}
                data-number={number}
                data-flagged={flag}
                aria-label={label}
                disabled={!active || Boolean(error)}
                aria-disabled={blocked || !active}
                onClick={() => move(number !== undefined ? "chord" : mode, index)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (number === undefined) move("flag", index);
                }}
              >
                {number !== undefined ? (
                  number || ""
                ) : flag ? (
                  <Flag size="55%" fill="currentColor" aria-hidden="true" />
                ) : (
                  ""
                )}
              </button>
            );
          })}
        </div>
        <p className={styles.hint}>
          Beginner · 10 mines · No pause or coaching. The final score is measured by the
          server; the live display is approximate.
        </p>
        {error && (
          <div role="alert" className={styles.error}>
            {error}{" "}
            <button type="button" onClick={() => window.location.reload()}>
              Refresh game
            </button>
          </div>
        )}
        {!active && (
          <div className={styles.result}>
            {attempt?.status === "won" && <strong>Verified time: {displayTime}</strong>}
            {attempt?.status === "lost" && (
              <p>Only successful clears count towards your best time.</p>
            )}
            {used === 3 ? (
              <p>All three attempts have been used.</p>
            ) : !game.open ? (
              <p>Registration is closed. New attempts are unavailable.</p>
            ) : (
              <button
                type="button"
                className={styles.primary}
                disabled={blocked}
                onClick={start}
              >
                {used ? "Play again" : "Start attempt"}
              </button>
            )}
          </div>
        )}
        {active && (
          <button
            type="button"
            className={styles.secondary}
            disabled={blocked}
            onClick={() => {
              if (
                window.confirm(
                  "Abandon this attempt? It will still count towards the three-attempt limit.",
                )
              )
                move("abandon", null);
            }}
          >
            Abandon attempt
          </button>
        )}
        {!active && (
          <Link href="/admin/event" className={styles.secondary}>
            Next participant / Return to event
          </Link>
        )}
        {active && (
          <p className={styles.hint}>
            Finish or abandon this attempt before selecting the next participant.
            Refreshing does not pause the timer.
          </p>
        )}
        {pending && (
          <span className={styles.hint} role="status">
            Saving…
          </span>
        )}
      </section>
    </div>
  );
}
