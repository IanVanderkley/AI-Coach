"use client";

import {
  Bomb,
  Check,
  Flag,
  FlagTriangleRight,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  X,
} from "lucide-react";
import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGameViewportScroll } from "@/components/play/use-game-viewport-scroll";

import { visibleBoardHash } from "@/lib/coach/visible-board-hash";
import { recordPracticeBest } from "@/lib/practice/personal-best";
import { completedPracticeSeconds } from "@/lib/practice/clock";
import { practiceReviewKind, practiceReviewLabels } from "@/lib/practice/board-review";
import {
  completedCompetitionMs,
  formatCompetitionTime,
  type CompetitionBoardResult,
} from "@/lib/events/local-competition-clock";
import { savePracticeReviewHandoff } from "@/lib/practice/review-handoff";
import type { PracticeSession } from "@/lib/practice/history";
import type { DifficultySettings } from "@/lib/game-settings";
import type { GameplayMove } from "@/lib/coach/types";
import type { GameCell } from "./board-fixture";
import { GameStats } from "./game-stats";
import { BoardControlsGuide } from "./board-controls-guide";
import { BoardReviewLegend, TriggeredMineIcon } from "./board-review-legend";
import { PracticeReviewAction } from "./practice-review-action";
import { PracticeRecoveryDialog } from "./practice-recovery-dialog";
import {
  clearPracticeRecovery,
  readPracticeRecovery,
  savePracticeRecovery,
  type PracticeRecoverySnapshot,
} from "@/lib/practice/in-progress";
import {
  PracticeResultDialog,
  type PracticeResultSummary,
} from "./practice-result-dialog";

type GameStatus = "ready" | "playing" | "won" | "lost";
type InputMode = "reveal" | "flag";
type Position = [number, number];
type MinesweeperBoardProps = {
  settings: DifficultySettings;
  /** Called once when a game ends, with everything the coach needs to replay it. */
  onGameComplete?: (session: PracticeSession) => Promise<string | null>;
  /** Called when a fresh game starts, so the previous report can be cleared. */
  onGameStart?: () => void;
  /** One supervised attempt per mount. The parent owns reservation and submission. */
  competition?: { onComplete: (result: CompetitionBoardResult) => void };
};

const numberClasses: Record<number, string> = {
  1: "number-one",
  2: "number-two",
  3: "number-three",
  4: "number-four",
  5: "number-five",
  6: "number-six",
  7: "number-seven",
  8: "number-eight",
};

function emptyBoard(rows: number, columns: number): GameCell[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({
      mine: false,
      adjacentMines: 0,
      revealed: false,
      flagged: false,
    })),
  );
}

function getNeighbors(
  row: number,
  col: number,
  rows: number,
  columns: number,
): Position[] {
  const result: Position[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (nextRow >= 0 && nextRow < rows && nextCol >= 0 && nextCol < columns) {
        result.push([nextRow, nextCol]);
      }
    }
  }
  return result;
}

function generateBoard(
  rows: number,
  columns: number,
  mines: number,
  safeRow: number,
  safeCol: number,
): GameCell[][] {
  const board = emptyBoard(rows, columns);
  let placed = 0;
  let maxAttempts = 1000; // Safety guard to prevent infinite loops

  while (placed < mines && maxAttempts > 0) {
    maxAttempts--;
    const row = Math.floor(Math.random() * rows);
    const col = Math.floor(Math.random() * columns);

    // 1. First-click safe zone check
    const inFirstClickSafeZone =
      Math.abs(row - safeRow) <= 1 && Math.abs(col - safeCol) <= 1;
    if (inFirstClickSafeZone || board[row][col].mine) continue;

    // 2. ANTI-CLUSTERING CHECK:
    // Count how many mines are already touching this candidate cell.
    // If it's already touching 3 or more mines, skip it to prevent massive density piles!
    const existingAdjacentMines = getNeighbors(row, col, rows, columns).filter(
      ([r, c]) => board[r][c].mine,
    ).length;

    // Allow placement if it's not overcrowded (you can tweak this number)
    if (existingAdjacentMines >= 3 && placed < mines * 0.8) {
      continue;
    }

    board[row][col].mine = true;
    placed++;
  }

  // Fallback: If safety limits blocked too many placements, fill the rest randomly
  while (placed < mines) {
    const row = Math.floor(Math.random() * rows);
    const col = Math.floor(Math.random() * columns);
    const inFirstClickSafeZone =
      Math.abs(row - safeRow) <= 1 && Math.abs(col - safeCol) <= 1;
    if (!inFirstClickSafeZone && !board[row][col].mine) {
      board[row][col].mine = true;
      placed++;
    }
  }

  // Recalculate adjacent numbers for all cells
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      board[row][col].adjacentMines = getNeighbors(row, col, rows, columns).filter(
        ([r, c]) => board[r][c].mine,
      ).length;
    }
  }

  return board;
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

/** Reveal a cell and, if it is zero, expand through adjacent empty cells and their numbered border. */
function revealArea(
  board: GameCell[][],
  starts: Position[],
  rows: number,
  columns: number,
) {
  const queue = [...starts];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const [row, col] = queue.shift()!;
    const key = `${row},${col}`;
    if (visited.has(key)) continue;
    visited.add(key);

    const cell = board[row][col];
    if (cell.flagged || cell.mine || cell.revealed) continue;
    cell.revealed = true;

    if (cell.adjacentMines === 0) {
      for (const [nextRow, nextCol] of getNeighbors(row, col, rows, columns)) {
        const neighbor = board[nextRow][nextCol];
        if (!neighbor.revealed && !neighbor.flagged && !neighbor.mine) {
          queue.push([nextRow, nextCol]);
        }
      }
    }
  }
}

export function MinesweeperBoard({
  settings,
  onGameComplete,
  onGameStart,
  competition,
}: MinesweeperBoardProps) {
  const isCompetition = competition !== undefined;
  const { rows, columns, mines } = settings;
  if (isCompetition && (rows !== 9 || columns !== 9 || mines !== 10)) {
    throw new Error("Competition requires a Beginner board");
  }
  const [board, setBoard] = useState<GameCell[][]>(() => emptyBoard(rows, columns));
  const [status, setStatus] = useState<GameStatus>("ready");
  const [coordinatesEnabled, setCoordinatesEnabled] = useState(false);
  const showCoordinates = !isCompetition && coordinatesEnabled;
  useEffect(() => {
    if (isCompetition) return;
    try {
      setCoordinatesEnabled(
        window.localStorage.getItem("ai-coach.practice-coordinates.v1") === "on",
      );
    } catch {
      // Coordinates are optional even when browser storage is unavailable.
    }
  }, [isCompetition]);
  function changeCoordinates(enabled: boolean) {
    if (isCompetition) return;
    setCoordinatesEnabled(enabled);
    try {
      window.localStorage.setItem(
        "ai-coach.practice-coordinates.v1",
        enabled ? "on" : "off",
      );
    } catch {
      // Preserve the choice for the mounted board.
    }
  }
  const [firstClick, setFirstClick] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [competitionElapsedMs, setCompetitionElapsedMs] = useState(0);
  const [inputMode, setInputMode] = useState<InputMode>("reveal");
  const [focusedCell, setFocusedCell] = useState({ row: 0, col: 0 });
  const [paused, setPaused] = useState(false);
  const [explodedCell, setExplodedCell] = useState<Position | null>(null);
  const [clockStarted, setClockStarted] = useState(false);
  const [resultSummary, setResultSummary] = useState<PracticeResultSummary | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState<PracticeRecoverySnapshot | null>(
    null,
  );
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const cellRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const gamePanelRef = useRef<HTMLElement | null>(null);
  const [gameViewRevision, setGameViewRevision] = useState(0);
  useGameViewportScroll(
    gamePanelRef,
    settings.rows > 9 && recoveryReady && !pendingRecovery && !replaceOpen && !resultsOpen
      ? String(gameViewRevision)
      : null,
  );

  // Recording for the coaching API. Moves are kept in a ref so replaying a
  // game does not re-render the board on every click. The clock is derived from
  // wall-clock timestamps, never from counting interval ticks, so a backgrounded
  // tab or a sleeping device cannot make the timer drift.
  const movesRef = useRef<GameplayMove[]>([]);
  const minesRef = useRef<number[]>([]);
  const startedAtRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number | null>(null);
  const pausedTotalRef = useRef(0);
  const lastChordRef = useRef<{ key: string; at: number } | null>(null);
  const reportedRef = useRef(false);
  const recoveryActiveRef = useRef(false);
  const replaceWasPausedRef = useRef(false);
  // Event listeners read the latest render's board instead of closing over an old one.
  const recoveryViewRef = useRef({ board, status, firstClick, inputMode, paused });
  recoveryViewRef.current = { board, status, firstClick, inputMode, paused };

  // The checksum describes only what the player could see after each move.
  const stampLastMove = useCallback((updatedBoard: GameCell[][]) => {
    const last = movesRef.current.at(-1);
    if (last) last.afterHash = visibleBoardHash(updatedBoard);
  }, []);

  const flaggedCount = useMemo(
    () => board.flat().filter((cell) => cell.flagged).length,
    [board],
  );
  const gameOver = status === "won" || status === "lost";

  // Active play time in milliseconds, excluding paused time. Every value the
  // player sees or sends to the coach comes from this one function.
  const activeElapsedMs = useCallback(() => {
    if (startedAtRef.current === null) return 0;
    const now = isCompetition ? performance.now() : Date.now();
    const currentPause = pausedAtRef.current === null ? 0 : now - pausedAtRef.current;
    return Math.max(
      0,
      now - startedAtRef.current - pausedTotalRef.current - currentPause,
    );
  }, [isCompetition]);

  // Do not write while a saved-game decision is pending. A completed game
  // clears its snapshot and remains in the normal completed-game repository.
  const persistCurrent = useCallback(() => {
    if (isCompetition || !recoveryActiveRef.current) return;
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      return;
    }
    const current = recoveryViewRef.current;
    if (
      current.status === "won" ||
      current.status === "lost" ||
      movesRef.current.length === 0
    ) {
      clearPracticeRecovery(storage, settings);
      return;
    }
    const snapshot: PracticeRecoverySnapshot = {
      version: 1,
      difficulty: settings.label.toLowerCase() as PracticeRecoverySnapshot["difficulty"],
      board: current.board.map((line) => line.map((cell) => ({ ...cell }))),
      status: current.status,
      firstClick: current.firstClick,
      inputMode: current.inputMode,
      paused: current.paused,
      elapsedMs: Math.floor(activeElapsedMs()),
      mines: [...minesRef.current],
      moves: movesRef.current.map((move) => ({ ...move })),
      updatedAt: Date.now(),
    };
    savePracticeRecovery(storage, settings, snapshot);
  }, [activeElapsedMs, isCompetition, settings]);

  // Read the stored game before enabling autosave, or the empty initial board
  // could overwrite the saved match during hydration.
  useEffect(() => {
    if (isCompetition) {
      // Competition never opens or modifies a personal Practice snapshot.
      recoveryActiveRef.current = false;
      setRecoveryReady(true);
      return;
    }
    let saved: PracticeRecoverySnapshot | null = null;
    try {
      saved = readPracticeRecovery(window.localStorage, settings);
    } catch {
      /* Storage blocked */
    }
    setPendingRecovery(saved);
    recoveryActiveRef.current = !saved;
    setRecoveryReady(true);
  }, [isCompetition, settings]);

  // Save after board actions, flag/mode changes, and manual pause/resume.
  useEffect(() => {
    persistCurrent();
  }, [board, status, firstClick, inputMode, paused, persistCurrent]);

  // Flush the latest timer on navigation, refresh and tab backgrounding.
  // Backgrounding auto-pauses and masks the board until the player resumes.
  useEffect(() => {
    if (isCompetition) return;
    const flush = () => persistCurrent();
    const pauseAndPersist = () => {
      const current = recoveryViewRef.current;
      if (
        recoveryActiveRef.current &&
        startedAtRef.current !== null &&
        pausedAtRef.current === null &&
        current.status !== "won" &&
        current.status !== "lost"
      ) {
        pausedAtRef.current = Date.now();
        setElapsedSeconds(Math.floor(activeElapsedMs() / 1000));
        recoveryViewRef.current = { ...current, paused: true };
        setPaused(true);
      }
      flush();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") pauseAndPersist();
    };
    window.addEventListener("pagehide", pauseAndPersist);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      flush();
      window.removeEventListener("pagehide", pauseAndPersist);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activeElapsedMs, isCompetition, persistCurrent]);

  useEffect(() => {
    if (!clockStarted || gameOver || paused) return;
    const update = () => {
      const elapsed = activeElapsedMs();
      if (isCompetition) setCompetitionElapsedMs(Math.floor(elapsed));
      else setElapsedSeconds(Math.floor(elapsed / 1000));
    };
    update();
    // The interval only triggers a re-render; the value itself is derived from
    // timestamps, so throttling in a background tab cannot lose time.
    const timer = window.setInterval(update, isCompetition ? 100 : 500);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [activeElapsedMs, clockStarted, gameOver, isCompetition, paused]);

  const recordMove = useCallback(
    (row: number, col: number, action: GameplayMove["action"]) => {
      if (startedAtRef.current === null && (!isCompetition || action === "reveal")) {
        startedAtRef.current = isCompetition ? performance.now() : Date.now();
        setClockStarted(true);
      }
      movesRef.current.push({
        row,
        col,
        action,
        atMs: activeElapsedMs(),
      });
    },
    [activeElapsedMs, isCompetition],
  );

  const togglePause = useCallback(() => {
    if (isCompetition || gameOver || !clockStarted) return;
    if (pausedAtRef.current === null) {
      pausedAtRef.current = Date.now();
      setElapsedSeconds(Math.floor(activeElapsedMs() / 1000));
      setPaused(true);
    } else {
      pausedTotalRef.current += Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
      setPaused(false);
    }
  }, [activeElapsedMs, clockStarted, gameOver, isCompetition]);

  // Hand the finished game to the coaching flow exactly once.
  useEffect(() => {
    if (status !== "won" && status !== "lost") return;
    if (reportedRef.current) return;
    reportedRef.current = true;

    if (competition) {
      // Exit before Practice bests, history, XP, recovery or coaching handoffs.
      const durationMs = completedCompetitionMs(movesRef.current.at(-1)?.atMs);
      setCompetitionElapsedMs(durationMs);
      competition.onComplete({ outcome: status, durationMs });
      return;
    }

    // The terminal action already has a timestamp. React scheduling, animation,
    // or a backgrounded tab must not add time to a completed recording.
    const finalSeconds = completedPracticeSeconds(
      movesRef.current.at(-1)?.atMs,
      activeElapsedMs(),
    );
    setElapsedSeconds(finalSeconds);

    const session: PracticeSession = {
      game: "minesweeper",
      difficulty: settings.label,
      rows,
      columns,
      mineCount: mines,
      outcome: status === "won" ? "win" : "loss",
      durationSeconds: finalSeconds,
      mines: [...minesRef.current],
      moves: movesRef.current.map((move) => ({ ...move })),
    };
    // A Practice personal best is browser-local, never a server-verified Ranked record.
    let personalBest: PracticeResultSummary["personalBest"] = null;
    if (status === "won") {
      try {
        personalBest = recordPracticeBest(
          window.localStorage,
          { rows, columns, mines },
          finalSeconds,
        );
      } catch {
        personalBest = {
          kind: "unavailable",
          bestSeconds: null,
          previousSeconds: null,
        };
      }
    }
    let reviewId: string | null = null;
    try {
      reviewId = savePracticeReviewHandoff(window.sessionStorage, session);
    } catch {
      /* Storage unavailable */
    }
    const xpSave = onGameComplete?.(session);
    setResultsOpen(true);
    setResultSummary({
      xpSave,
      outcome: session.outcome,
      difficulty: settings.label,
      durationSeconds: finalSeconds,
      moveCount: session.moves.length,
      flagsOnBoard: board.flat().filter((cell) => cell.flagged).length,
      personalBest,
      reviewId,
    });
  }, [
    activeElapsedMs,
    status,
    onGameComplete,
    competition,
    settings.label,
    rows,
    columns,
    mines,
    board,
  ]);

  const newGame = useCallback(() => {
    if (isCompetition) return;
    try {
      clearPracticeRecovery(window.localStorage, settings);
    } catch {
      /* Storage blocked */
    }
    recoveryActiveRef.current = true;
    setPendingRecovery(null);
    setReplaceOpen(false);
    setGameViewRevision((revision) => revision + 1);
    onGameStart?.();
    setBoard(emptyBoard(rows, columns));
    setStatus("ready");
    setFirstClick(true);
    setElapsedSeconds(0);
    setInputMode("reveal");
    setPaused(false);
    setExplodedCell(null);
    setClockStarted(false);
    setResultsOpen(false);
    setResultSummary(null);
    movesRef.current = [];
    minesRef.current = [];
    startedAtRef.current = null;
    pausedAtRef.current = null;
    pausedTotalRef.current = 0;
    lastChordRef.current = null;
    reportedRef.current = false;
  }, [rows, columns, onGameStart, settings, isCompetition]);

  const resumeSavedGame = useCallback(() => {
    if (isCompetition || !pendingRecovery) return;
    const saved = pendingRecovery;
    // Restore exactly the same mine layout, visible cells and stamped move list.
    // Time spent on other pages is excluded; Resume Game starts the clock now.
    const now = Date.now();
    movesRef.current = saved.moves.map((move) => ({ ...move }));
    minesRef.current = [...saved.mines];
    startedAtRef.current = now - saved.elapsedMs;
    pausedAtRef.current = null;
    pausedTotalRef.current = 0;
    lastChordRef.current = null;
    reportedRef.current = false;
    recoveryViewRef.current = {
      board: saved.board,
      status: saved.status,
      firstClick: saved.firstClick,
      inputMode: saved.inputMode,
      paused: false,
    };
    setBoard(saved.board.map((line) => line.map((cell) => ({ ...cell }))));
    setStatus(saved.status);
    setFirstClick(saved.firstClick);
    setInputMode(saved.inputMode);
    setElapsedSeconds(Math.floor(saved.elapsedMs / 1000));
    setClockStarted(true);
    setPaused(false);
    setExplodedCell(null);
    setFocusedCell({ row: 0, col: 0 });
    setResultsOpen(false);
    setResultSummary(null);
    setPendingRecovery(null);
    recoveryActiveRef.current = true;
    setGameViewRevision((revision) => revision + 1);
    onGameStart?.();
  }, [pendingRecovery, onGameStart, isCompetition]);

  const discardSavedGame = useCallback(() => {
    newGame();
  }, [newGame]);

  const requestNewGame = useCallback(() => {
    if (isCompetition || !recoveryReady || pendingRecovery) return;
    if (!gameOver && movesRef.current.length > 0) {
      replaceWasPausedRef.current = paused;
      if (!paused && startedAtRef.current !== null) {
        pausedAtRef.current = Date.now();
        setElapsedSeconds(Math.floor(activeElapsedMs() / 1000));
        recoveryViewRef.current = { ...recoveryViewRef.current, paused: true };
        setPaused(true);
      }
      setReplaceOpen(true);
      return;
    }
    newGame();
  }, [
    recoveryReady,
    pendingRecovery,
    gameOver,
    paused,
    activeElapsedMs,
    newGame,
    isCompetition,
  ]);

  const keepExistingGame = useCallback(() => {
    setReplaceOpen(false);
    if (!replaceWasPausedRef.current && pausedAtRef.current !== null) {
      pausedTotalRef.current += Date.now() - pausedAtRef.current;
      pausedAtRef.current = null;
      recoveryViewRef.current = { ...recoveryViewRef.current, paused: false };
      setPaused(false);
    }
  }, []);

  const toggleFlag = useCallback(
    (row: number, col: number) => {
      if (gameOver || paused) return;
      const cell = board[row][col];
      if (cell.revealed) return;
      const currentFlagCount = board.flat().filter((item) => item.flagged).length;
      if (!cell.flagged && currentFlagCount >= mines) return;
      recordMove(row, col, cell.flagged ? "unflag" : "flag");
      const next = board.map((line) => line.map((item) => ({ ...item })));
      next[row][col].flagged = !cell.flagged;
      stampLastMove(next);
      setBoard(next);
    },
    [board, gameOver, mines, paused, recordMove, stampLastMove],
  );

  const finishIfWon = useCallback(
    (nextBoard: GameCell[][]) => {
      const revealedSafeCells = nextBoard
        .flat()
        .filter((cell) => cell.revealed && !cell.mine).length;
      if (revealedSafeCells === rows * columns - mines) setStatus("won");
      else setStatus("playing");
    },
    [columns, mines, rows],
  );

  const revealCell = useCallback(
    (row: number, col: number) => {
      if (gameOver || paused) return;
      let working = board.map((line) => line.map((cell) => ({ ...cell })));
      if (working[row][col].revealed || working[row][col].flagged) return;
      recordMove(row, col, "reveal");

      if (firstClick) {
        const flags = working.map((line) => line.map((cell) => cell.flagged));
        working = generateBoard(rows, columns, mines, row, col);
        minesRef.current = working
          .flat()
          .map((cell, index) => (cell.mine ? index : -1))
          .filter((index) => index >= 0);
        working = working.map((line, r) =>
          line.map((cell, c) => ({ ...cell, flagged: flags[r][c] })),
        );
        setFirstClick(false);
      }

      if (working[row][col].mine) {
        working[row][col].revealed = true;
        working = working.map((line) =>
          line.map((cell) => ({ ...cell, revealed: cell.revealed || cell.mine })),
        );
        stampLastMove(working);
        setBoard(working);
        setExplodedCell([row, col]);
        setStatus("lost");
        return;
      }

      revealArea(working, [[row, col]], rows, columns);
      stampLastMove(working);
      setBoard(working);
      finishIfWon(working);
    },
    [
      board,
      columns,
      firstClick,
      finishIfWon,
      gameOver,
      mines,
      paused,
      recordMove,
      rows,
      stampLastMove,
    ],
  );

  // Chording: if both mouse buttons are held on a revealed number (or the middle
  // mouse button is used), reveal all unflagged neighbors only when the adjacent
  // flag count exactly matches the number. A wrongly placed flag can still lose.
  // Tapping or keyboard-activating a number does the same, so touch players have
  // a way to chord.
  const chordCell = useCallback(
    (row: number, col: number) => {
      if (gameOver || paused) return;
      const target = board[row][col];
      if (!target.revealed || target.adjacentMines <= 0) return;

      const neighbors = getNeighbors(row, col, rows, columns);
      const adjacentFlags = neighbors.filter(([r, c]) => board[r][c].flagged).length;
      if (adjacentFlags !== target.adjacentMines) return;

      const working = board.map((line) => line.map((cell) => ({ ...cell })));
      const toReveal = neighbors.filter(
        ([r, c]) => !working[r][c].flagged && !working[r][c].revealed,
      );
      if (toReveal.length === 0) return;

      // A both-button chord also fires a click; ignore the duplicate.
      const key = `${row},${col}`;
      const now = Date.now();
      if (lastChordRef.current?.key === key && now - lastChordRef.current.at < 300) {
        return;
      }
      lastChordRef.current = { key, at: now };
      recordMove(row, col, "chord");

      // If any unflagged neighbor is a mine, chording reveals it and ends the game.
      const hit = toReveal.find(([r, c]) => working[r][c].mine);
      if (hit) {
        setExplodedCell(hit);
        for (const [r, c] of toReveal) {
          if (working[r][c].mine) working[r][c].revealed = true;
        }
        const lostBoard = working.map((line) =>
          line.map((cell) => ({
            ...cell,
            revealed: cell.revealed || cell.mine,
          })),
        );
        stampLastMove(lostBoard);
        setBoard(lostBoard);
        setStatus("lost");
        return;
      }

      revealArea(working, toReveal, rows, columns);
      stampLastMove(working);
      setBoard(working);
      finishIfWon(working);
    },
    [board, finishIfWon, gameOver, paused, recordMove, rows, columns, stampLastMove],
  );

  const handleContextMenu = (
    event: MouseEvent<HTMLButtonElement>,
    row: number,
    col: number,
  ) => {
    event.preventDefault();
    if (board[row][col].revealed) return;
    toggleFlag(row, col);
  };

  const handleMouseDown = (
    event: MouseEvent<HTMLButtonElement>,
    row: number,
    col: number,
  ) => {
    // `buttons === 3` means left and right mouse buttons are both held.
    // `button === 1` also supports the usual middle-click chord shortcut.
    if (event.buttons === 3 || event.button === 1) {
      event.preventDefault();
      chordCell(row, col);
    }
  };

  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    row: number,
    col: number,
  ) => {
    const movement: Record<string, Position> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const offset = movement[event.key];
    if (!offset) return;

    event.preventDefault();
    const nextRow = Math.max(0, Math.min(rows - 1, row + offset[0]));
    const nextCol = Math.max(0, Math.min(columns - 1, col + offset[1]));
    setFocusedCell({ row: nextRow, col: nextCol });
    cellRefs.current[nextRow * columns + nextCol]?.focus();
  };

  const boardStyle = {
    "--board-columns": columns,
    "--board-rows": rows,
    "--board-min-width": `${columns * 32 + (columns - 1) * 2 + 6}px`,
  } as CSSProperties;

  return (
    <section
      ref={gamePanelRef}
      className="game-panel"
      aria-label={`${settings.label} Minesweeper game`}
    >
      <GameStats
        minesRemaining={mines - flaggedCount}
        totalMines={mines}
        flaggedCount={flaggedCount}
        elapsedTime={
          isCompetition
            ? formatCompetitionTime(competitionElapsedMs)
            : formatTime(elapsedSeconds)
        }
        mode={isCompetition ? "competition" : "practice"}
        difficulty={settings.label}
        status={
          !recoveryReady
            ? "loading"
            : pendingRecovery
              ? "saved"
              : paused && !gameOver
                ? "paused"
                : status
        }
      />

      <div className="practice-controls">
        <div className="game-controls" role="group" aria-label="Board controls">
          <button
            type="button"
            className={inputMode === "reveal" ? "mode-button active" : "mode-button"}
            aria-pressed={inputMode === "reveal"}
            onClick={() => setInputMode("reveal")}
            disabled={gameOver || paused || !recoveryReady || pendingRecovery !== null}
          >
            <MousePointer2 size={15} aria-hidden="true" /> Reveal
          </button>
          <button
            type="button"
            className={inputMode === "flag" ? "mode-button active" : "mode-button"}
            aria-pressed={inputMode === "flag"}
            onClick={() => setInputMode("flag")}
            disabled={gameOver || paused || !recoveryReady || pendingRecovery !== null}
          >
            <FlagTriangleRight size={15} aria-hidden="true" /> Flag
          </button>
        </div>
        {!isCompetition && (
          <div className="practice-actions">
            <button
              type="button"
              className="mode-button pause-button"
              aria-pressed={paused}
              onClick={togglePause}
              disabled={
                gameOver ||
                !clockStarted ||
                !recoveryReady ||
                pendingRecovery !== null ||
                replaceOpen
              }
            >
              {paused ? (
                <Play size={15} aria-hidden="true" />
              ) : (
                <Pause size={15} aria-hidden="true" />
              )}
              {paused ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              className="new-game"
              onClick={requestNewGame}
              disabled={!recoveryReady || pendingRecovery !== null || replaceOpen}
            >
              <RotateCcw size={15} aria-hidden="true" /> New Game
            </button>
          </div>
        )}
      </div>

      {gameOver && (
        <div
          className={`practice-board-outcome ${status === "won" ? "is-win" : "is-loss"}`}
          role="status"
        >
          {status === "won" ? (
            <Trophy size={25} aria-hidden="true" />
          ) : (
            <Bomb size={25} aria-hidden="true" />
          )}
          <div>
            <strong>
              {status === "won"
                ? `Congratulations on your ${settings.label} win!`
                : "Better luck on your next try!"}
            </strong>
            <span>
              {status === "won"
                ? `You cleared the board in ${isCompetition ? formatCompetitionTime(competitionElapsedMs) : formatTime(elapsedSeconds)}. Great work!`
                : "That mine ended your run. Every game is a chance to improve."}
            </span>
          </div>
          {resultSummary && !resultsOpen && (
            <button
              type="button"
              className="finished-result-reopen"
              onClick={() => setResultsOpen(true)}
            >
              View results
            </button>
          )}
        </div>
      )}

      <div className="board-area">
        {!isCompetition && (
          <label className="practice-coordinates-toggle">
            <input
              type="checkbox"
              checked={showCoordinates}
              onChange={(event) => changeCoordinates(event.target.checked)}
            />
            Show row and column numbers
          </label>
        )}
        {paused && !gameOver && (
          <div className="practice-board-paused" role="status">
            <Pause size={27} aria-hidden="true" />
            <strong>Game paused</strong>
            <span>Select Resume above to continue your board.</span>
          </div>
        )}
        <p className="sr-only" id="board-keyboard-instructions">
          Use the arrow keys to move between cells. Press Enter or Space to reveal or flag
          a cell according to the selected action mode. On a revealed number, Enter or
          Space chords when the flags around it match.
        </p>
        <p className="board-scroll-hint">Swipe or scroll the board to see all columns.</p>
        <div className="practice-board-scroll" data-paused={paused && !gameOver}>
          <div
            className="minesweeper-board"
            data-coordinates={showCoordinates ? "true" : undefined}
            style={boardStyle}
            role="grid"
            aria-label={`${settings.label}: ${rows} by ${columns}, ${mines} mines`}
            aria-describedby="board-keyboard-instructions"
            onContextMenu={(event) => event.preventDefault()}
          >
            {board.map((line, row) =>
              line.map((cell, col) => {
                const isExploded =
                  status === "lost" &&
                  explodedCell !== null &&
                  explodedCell[0] === row &&
                  explodedCell[1] === col;
                const reviewKind = practiceReviewKind(
                  status,
                  isCompetition,
                  cell,
                  isExploded,
                );
                const classes = [
                  "cell",
                  cell.revealed ? "revealed" : "unrevealed",
                  cell.flagged ? "flagged" : "",
                  cell.revealed && cell.adjacentMines > 0
                    ? (numberClasses[cell.adjacentMines] ?? "")
                    : "",
                  isExploded ? "mine-exploded" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={`${row}-${col}`}
                    ref={(element) => {
                      cellRefs.current[row * columns + col] = element;
                    }}
                    type="button"
                    className={classes}
                    style={
                      showCoordinates
                        ? { gridRow: row + 2, gridColumn: col + 2 }
                        : undefined
                    }
                    data-practice-review-kind={reviewKind ?? undefined}
                    role="gridcell"
                    aria-rowindex={row + 1}
                    aria-colindex={col + 1}
                    tabIndex={row === focusedCell.row && col === focusedCell.col ? 0 : -1}
                    aria-label={
                      reviewKind
                        ? `Row ${row + 1}, column ${col + 1}, ${practiceReviewLabels[reviewKind]}`
                        : cell.flagged
                          ? `Row ${row + 1}, column ${col + 1}, flagged`
                          : cell.revealed
                            ? `Row ${row + 1}, column ${col + 1}, ${
                                cell.mine
                                  ? isExploded
                                    ? "mine, this ended the game"
                                    : "mine"
                                  : cell.adjacentMines
                                    ? `${cell.adjacentMines} neighboring mines`
                                    : "empty"
                              }`
                            : `Row ${row + 1}, column ${col + 1}, covered`
                    }
                    onMouseDown={(event) => handleMouseDown(event, row, col)}
                    onFocus={() => setFocusedCell({ row, col })}
                    onKeyDown={(event) => handleCellKeyDown(event, row, col)}
                    onClick={() => {
                      if (gameOver || paused) return;
                      if (cell.revealed) {
                        // Tapping or keyboard-activating a number chords it,
                        // which also gives touch players a chord gesture.
                        if (inputMode === "reveal") chordCell(row, col);
                        return;
                      }
                      if (inputMode === "flag") toggleFlag(row, col);
                      else revealCell(row, col);
                    }}
                    onContextMenu={(event) => handleContextMenu(event, row, col)}
                    disabled={
                      gameOver || paused || !recoveryReady || pendingRecovery !== null
                    }
                  >
                    {reviewKind === "correct-flag" || reviewKind === "wrong-flag" ? (
                      <>
                        <Flag
                          className="cell-flag"
                          fill="currentColor"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        {reviewKind === "correct-flag" ? (
                          <Check className="practice-review-mark" aria-hidden="true" />
                        ) : (
                          <X className="practice-review-mark" aria-hidden="true" />
                        )}
                      </>
                    ) : reviewKind === "hit" ? (
                      <TriggeredMineIcon className="practice-review-mine" />
                    ) : reviewKind === "mine" ? (
                      <Bomb className="practice-review-mine" aria-hidden="true" />
                    ) : cell.flagged ? (
                      <Flag className="cell-flag" fill="currentColor" strokeWidth={1.5} />
                    ) : cell.revealed && cell.mine ? (
                      <Bomb size={16} aria-label="Mine" />
                    ) : cell.revealed && cell.adjacentMines > 0 ? (
                      cell.adjacentMines
                    ) : null}
                  </button>
                );
              }),
            )}
            {showCoordinates && (
              <>
                {Array.from({ length: columns }, (_, col) => (
                  <span
                    key={`coordinate-col-${col}`}
                    className="practice-board-coordinate"
                    aria-hidden="true"
                    style={{ gridRow: 1, gridColumn: col + 2 }}
                  >
                    {col + 1}
                  </span>
                ))}
                {Array.from({ length: rows }, (_, row) => (
                  <span
                    key={`coordinate-row-${row}`}
                    className="practice-board-coordinate"
                    aria-hidden="true"
                    style={{ gridRow: row + 2, gridColumn: 1 }}
                  >
                    {row + 1}
                  </span>
                ))}
              </>
            )}
          </div>
        </div>
        {gameOver && !isCompetition && <BoardReviewLegend />}
        {gameOver && !isCompetition && resultSummary && (
          <PracticeReviewAction
            reviewId={resultSummary.reviewId}
            saveResult={resultSummary.xpSave}
          />
        )}
      </div>

      {!isCompetition && (
        <>
          <PracticeRecoveryDialog
            saved={pendingRecovery}
            replaceOpen={replaceOpen}
            difficulty={settings.label}
            onResume={resumeSavedGame}
            onDiscardSaved={discardSavedGame}
            onReplace={newGame}
            onKeepPlaying={keepExistingGame}
          />

          <PracticeResultDialog
            result={gameOver && resultsOpen ? resultSummary : null}
            onPlayAgain={newGame}
            onDismiss={() => setResultsOpen(false)}
          />

          <BoardControlsGuide
            mode="practice"
            rows={rows}
            columns={columns}
            mines={mines}
          />
        </>
      )}
    </section>
  );
}
