'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Dices, RotateCcw, Settings2, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import type { Player } from '@/lib/data';
import './connect4.css';

export type Connect4PlayerId = 1 | 2;
export type Connect4Cell = Connect4PlayerId | null;
type ViewMode = 'tablet' | 'arena';

interface Connect4Coord {
  row: number;
  col: number;
}

interface Connect4Snapshot {
  board: Connect4Cell[][];
  activePlayer: Connect4PlayerId;
  darts: number;
  turns: number;
  columnTargets: number[];
  winner: Connect4PlayerId | 'draw' | null;
  winningLine: Connect4Coord[];
}

interface Connect4ClientProps {
  players: Player[];
  currentUser?: { name?: string; role?: string; id?: number } | null;
}

const ROWS = 6;
const COLS = 7;
const TURNS_PER_ROTATION = 3;
const CACHE_KEY = 'lions_active_connect4_session_v1';

function createEmptyBoard(): Connect4Cell[][] {
  return Array.from({ length: ROWS }, () => Array<Connect4Cell>(COLS).fill(null));
}

function cloneBoard(board: Connect4Cell[][]): Connect4Cell[][] {
  return board.map((row) => [...row]);
}

function generateRandomColumnTargets(previous?: number[]): number[] {
  const pool = Array.from({ length: 20 }, (_, i) => i + 1); // 1..20 (kein Bullseye!)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const next = pool.slice(0, COLS);
  // Verhindern, dass exakt dieselbe Reihenfolge erneut erscheint
  if (previous && previous.every((v, idx) => v === next[idx])) {
    return pool.slice(1, COLS + 1);
  }
  return next;
}

function getShortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'PL';
}

function checkConnect4Win(
  board: Connect4Cell[][],
  player: Connect4PlayerId
): Connect4Coord[] | null {
  const directions = [
    { dr: 0, dc: 1 }, // horizontal
    { dr: 1, dc: 0 }, // vertikal
    { dr: 1, dc: 1 }, // diagonal rechts-unten
    { dr: 1, dc: -1 }, // diagonal links-unten
  ];

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== player) continue;
      for (const { dr, dc } of directions) {
        const line: Connect4Coord[] = [{ row: r, col: c }];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== player) {
            break;
          }
          line.push({ row: nr, col: nc });
        }
        if (line.length === 4) {
          return line;
        }
      }
    }
  }
  return null;
}

function isBoardFull(board: Connect4Cell[][]): boolean {
  return board[0].every((cell) => cell !== null);
}

function playConnect4Sound(kind: 'drop' | 'miss' | 'rotate' | 'win') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tone = (
      freq: number,
      offset: number,
      duration: number,
      type: OscillatorType = 'triangle',
      gainVal = 0.11
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(gainVal, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + duration);
    };

    if (kind === 'drop') {
      tone(320, 0, 0.06, 'sine', 0.12);
      tone(520, 0.05, 0.09, 'triangle', 0.1);
    } else if (kind === 'rotate') {
      tone(440, 0, 0.07, 'sine', 0.1);
      tone(587.33, 0.07, 0.07, 'sine', 0.1);
      tone(783.99, 0.14, 0.14, 'triangle', 0.12);
    } else if (kind === 'win') {
      tone(523.25, 0, 0.11, 'triangle', 0.14);
      tone(659.25, 0.1, 0.11, 'triangle', 0.14);
      tone(783.99, 0.2, 0.13, 'triangle', 0.14);
      tone(1046.5, 0.32, 0.4, 'sine', 0.16);
    } else {
      tone(180, 0, 0.1, 'sine', 0.07);
    }
    setTimeout(() => ctx.close().catch(() => {}), 950);
  } catch {}
}

function Icon({
  name,
  size = 20,
}: {
  name: 'undo' | 'miss' | 'next' | 'grid' | 'tv';
  size?: number;
}) {
  const paths = {
    undo: <path d="M9 7 4 12l5 5M5 12h8a6 6 0 1 1 0 12h-2" />,
    miss: <path d="m6 6 12 12M18 6 6 18" />,
    next: <path d="m8 5 7 7-7 7M18 5v14" />,
    grid: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
    tv: <path d="M4 6h16v11H4zM9 21h6M12 17v4M9 2l3 3 3-3" />,
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function Mark({
  player,
  playerName,
  className = '',
}: {
  player: Connect4PlayerId;
  playerName?: string;
  className?: string;
}) {
  return (
    <span
      className={`player-mark player-${player} ${className}`}
      aria-label={`Chip von ${playerName || `Spieler ${player}`}`}
    >
      <span />
    </span>
  );
}

function GameGrid({
  board,
  targets,
  winningLine,
  justRotated,
  p1Name,
  p2Name,
  onColumn,
  interactive = false,
}: {
  board: Connect4Cell[][];
  targets: number[];
  winningLine: Connect4Coord[];
  justRotated: boolean;
  p1Name: string;
  p2Name: string;
  onColumn?: (column: number) => void;
  interactive?: boolean;
}) {
  const hasWinner = winningLine.length > 0;
  const isWinCell = (r: number, c: number) =>
    winningLine.some((coord) => coord.row === r && coord.col === c);

  return (
    <div className={`game-grid ${interactive ? 'is-interactive' : ''}`}>
      {targets.map((target, column) => {
        const isFull = board[0][column] !== null;
        return (
          <button
            type="button"
            className={`column-head ${isFull ? 'col-full' : ''} ${
              justRotated ? 'just-rotated' : ''
            }`}
            key={`target-${column}-${target}`}
            onClick={() => onColumn?.(column)}
            disabled={!interactive || isFull}
            aria-label={`Treffer auf Segment ${target} eintragen`}
          >
            <span className="target-kicker">{isFull ? 'VOLL' : 'ZIEL'}</span>
            <strong>{target}</strong>
            {interactive && <span className="tap-hint">{isFull ? 'GESPERRT' : 'ANTIPPEN'}</span>}
          </button>
        );
      })}

      {board.flatMap((row, rowIndex) =>
        row.map((cell, columnIndex) => {
          const isFull = board[0][columnIndex] !== null;
          const win = isWinCell(rowIndex, columnIndex);
          return (
            <button
              type="button"
              className={`cell ${hasWinner && !win ? 'dimmed' : ''}`}
              key={`${rowIndex}-${columnIndex}`}
              onClick={() => onColumn?.(columnIndex)}
              disabled={!interactive || isFull}
              tabIndex={interactive && !isFull ? 0 : -1}
              aria-label={`Spalte ${columnIndex + 1}${cell ? ', belegt' : ''}`}
            >
              {cell && (
                <Mark
                  player={cell}
                  playerName={cell === 1 ? p1Name : p2Name}
                  className={win ? 'winning-chip' : ''}
                />
              )}
            </button>
          );
        })
      )}
      <div className="grid-base" />
    </div>
  );
}

export default function Connect4Client({ players: dbPlayers, currentUser }: Connect4ClientProps) {
  const validPlayers = useMemo(
    () => dbPlayers.filter((p) => !p.name.startsWith('Board ')),
    [dbPlayers]
  );

  const defaultP1 = useMemo(() => {
    const match = validPlayers.find(
      (p) => p.name.trim().toLowerCase() === currentUser?.name?.trim().toLowerCase()
    );
    return match?.name || validPlayers[0]?.name || 'Sebastian';
  }, [validPlayers, currentUser]);

  const defaultP2 = useMemo(() => {
    const second = validPlayers.find((p) => p.name !== defaultP1);
    return second?.name || 'Dirk';
  }, [validPlayers, defaultP1]);

  const [view, setView] = useState<ViewMode>('tablet');
  const [p1Name, setP1Name] = useState<string>(defaultP1);
  const [p2Name, setP2Name] = useState<string>(defaultP2);
  const [boardId, setBoardId] = useState<string>('01');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [board, setBoard] = useState<Connect4Cell[][]>(() => createEmptyBoard());
  const [activePlayer, setActivePlayer] = useState<Connect4PlayerId>(1);
  const [darts, setDarts] = useState<number>(0);
  const [turns, setTurns] = useState<number>(0);
  const [columnTargets, setColumnTargets] = useState<number[]>(() => [18, 4, 12, 9, 20, 7, 15]);
  const [winner, setWinner] = useState<Connect4PlayerId | 'draw' | null>(null);
  const [winningLine, setWinningLine] = useState<Connect4Coord[]>([]);
  const [history, setHistory] = useState<Connect4Snapshot[]>([]);
  const [justRotated, setJustRotated] = useState<boolean>(false);
  const [rotationBanner, setRotationBanner] = useState<string | null>(null);

  // Setup Modal
  const [showSetup, setShowSetup] = useState<boolean>(false);
  const [setupP1, setSetupP1] = useState<string>(defaultP1);
  const [setupP2, setSetupP2] = useState<string>(defaultP2);
  const [setupStarter, setSetupStarter] = useState<'random' | 1 | 2>('random');

  // Crash- & Wisch-Schutz
  const [cachedResume, setCachedResume] = useState<any | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const b = params.get('board');
    if (b && ['1', '2', '3', '4', '5'].includes(b)) {
      setBoardId(b.padStart(2, '0'));
    }
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && !parsed.winner && Array.isArray(parsed.board) && parsed.turns + parsed.darts > 0) {
          setCachedResume(parsed);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (winner) {
      try {
        localStorage.removeItem(CACHE_KEY);
      } catch {}
      return;
    }
    if (turns > 0 || darts > 0) {
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            p1Name,
            p2Name,
            boardId,
            board,
            activePlayer,
            darts,
            turns,
            columnTargets,
            winner,
            winningLine,
            updatedAt: Date.now(),
          })
        );
      } catch {}
    }
  }, [p1Name, p2Name, boardId, board, activePlayer, darts, turns, columnTargets, winner, winningLine]);

  const turnsUntilRotation = TURNS_PER_ROTATION - (turns % TURNS_PER_ROTATION);

  const pushHistory = () => {
    setHistory((items) => [
      ...items.slice(-49),
      {
        board: cloneBoard(board),
        activePlayer,
        darts,
        turns,
        columnTargets: [...columnTargets],
        winner,
        winningLine: [...winningLine],
      },
    ]);
  };

  const triggerSound = (kind: 'drop' | 'miss' | 'rotate' | 'win') => {
    if (soundEnabled) playConnect4Sound(kind);
  };

  const recordHit = (column: number) => {
    if (winner || darts >= 3) return;
    const revRow = [...board].reverse().findIndex((row) => row[column] === null);
    if (revRow === -1) return; // Spalte voll -> prallt ab
    const realRow = ROWS - 1 - revRow;

    pushHistory();
    const nextBoard = cloneBoard(board);
    nextBoard[realRow][column] = activePlayer;

    const winLine = checkConnect4Win(nextBoard, activePlayer);
    setBoard(nextBoard);
    setDarts((v) => v + 1);
    setRotationBanner(null);

    if (winLine) {
      setWinner(activePlayer);
      setWinningLine(winLine);
      triggerSound('win');
    } else if (isBoardFull(nextBoard)) {
      setWinner('draw');
      setWinningLine([]);
      triggerSound('win');
    } else {
      triggerSound('drop');
    }
  };

  const handleMiss = () => {
    if (winner || darts >= 3) return;
    pushHistory();
    setDarts((v) => v + 1);
    setRotationBanner(null);
    triggerSound('miss');
  };

  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setBoard(prev.board);
    setActivePlayer(prev.activePlayer);
    setDarts(prev.darts);
    setTurns(prev.turns);
    setColumnTargets(prev.columnTargets);
    setWinner(prev.winner);
    setWinningLine(prev.winningLine);
    setHistory((items) => items.slice(0, -1));
  };

  const finishTurn = () => {
    if (winner) return;
    pushHistory();
    const nextTurns = turns + 1;
    setDarts(0);
    setActivePlayer((v) => (v === 1 ? 2 : 1));
    setTurns(nextTurns);

    // Nach jeder 3. gespielten Aufnahme: 7 neue Zufallszahlen (1–20, kein Bull)!
    if (nextTurns > 0 && nextTurns % TURNS_PER_ROTATION === 0) {
      const freshTargets = generateRandomColumnTargets(columnTargets);
      setColumnTargets(freshTargets);
      setJustRotated(true);
      setRotationBanner('🔄 ZAHLENWECHSEL! Neue Segmente für alle 7 Spalten!');
      triggerSound('rotate');
      setTimeout(() => setJustRotated(false), 750);
    } else {
      setRotationBanner(null);
    }
  };

  const startNewGame = (
    name1 = setupP1.trim() || 'Sebastian',
    name2 = setupP2.trim() || 'Dirk',
    starterChoice = setupStarter
  ) => {
    const starter: Connect4PlayerId =
      starterChoice === 'random' ? (Math.random() < 0.5 ? 1 : 2) : starterChoice;
    const freshTargets = generateRandomColumnTargets();
    setP1Name(name1);
    setP2Name(name2);
    setBoard(createEmptyBoard());
    setActivePlayer(starter);
    setDarts(0);
    setTurns(0);
    setColumnTargets(freshTargets);
    setWinner(null);
    setWinningLine([]);
    setHistory([]);
    setCachedResume(null);
    setShowSetup(false);
    setJustRotated(true);
    setRotationBanner(
      starterChoice === 'random'
        ? `🎲 Zufallslos: ${starter === 1 ? name1 : name2} eröffnet!`
        : null
    );
    setTimeout(() => setJustRotated(false), 600);
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {}
  };

  const resumeCached = () => {
    if (!cachedResume) return;
    setP1Name(cachedResume.p1Name || defaultP1);
    setP2Name(cachedResume.p2Name || defaultP2);
    setBoardId(cachedResume.boardId || '01');
    setBoard(cachedResume.board);
    setActivePlayer(cachedResume.activePlayer || 1);
    setDarts(cachedResume.darts || 0);
    setTurns(cachedResume.turns || 0);
    setColumnTargets(cachedResume.columnTargets || generateRandomColumnTargets());
    setWinner(null);
    setWinningLine([]);
    setHistory([]);
    setCachedResume(null);
  };

  const discardCached = () => {
    setCachedResume(null);
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {}
  };

  const scaleClass = useMemo(() => (view === 'arena' ? 'arena-preview' : 'tablet-preview'), [view]);
  const winnerName = winner === 1 ? p1Name : winner === 2 ? p2Name : null;

  return (
    <div className="connect4-scope">
      <div className="app">
        <nav className="view-switcher" aria-label="Ansicht wählen">
          <Link href="/special" className="back-pill">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Arena</span>
          </Link>
          <button
            type="button"
            className={view === 'tablet' ? 'selected' : ''}
            onClick={() => setView('tablet')}
          >
            <Icon name="grid" /> Tablet-Cockpit
          </button>
          <button
            type="button"
            className={view === 'arena' ? 'selected' : ''}
            onClick={() => setView('arena')}
          >
            <Icon name="tv" /> Zuschauer-Monitor
          </button>
          <button
            type="button"
            className="compact-btn"
            onClick={() => {
              setSetupP1(p1Name);
              setSetupP2(p2Name);
              setShowSetup(true);
            }}
            title="Spieler, Monitor & Neues Spiel"
          >
            <Settings2 className="w-4 h-4" />
            <span>Neu</span>
          </button>
        </nav>

        {/* Wiederherstellungs-Dialog */}
        {cachedResume && view === 'tablet' && (
          <div className="max-w-[768px] mx-auto mb-3 px-2">
            <div className="rounded-xl p-4 bg-cyan-500/15 border border-cyan-400/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                  ⚠️ Unterbrochenes Connect-4-Spiel gefunden!
                </div>
                <div className="text-xs text-slate-200 mt-0.5">
                  {cachedResume.p1Name} vs. {cachedResume.p2Name} · Aufnahme {cachedResume.turns + 1}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resumeCached}
                  className="min-h-[44px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
                >
                  ▶ Fortsetzen
                </button>
                <button
                  type="button"
                  onClick={discardCached}
                  className="min-h-[44px] px-3 rounded-lg bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-bold"
                >
                  ✕ Verwerfen
                </button>
              </div>
            </div>
          </div>
        )}

        <div className={scaleClass}>
          {view === 'tablet' ? (
            <main className="tablet-shell">
              <header className="tablet-header">
                <div className="brand">
                  <span className="brand-icon">
                    <span />
                    <span />
                    <span />
                    <span />
                  </span>
                  <div>
                    <strong>DARTS</strong>
                    <span>CONNECT 4</span>
                  </div>
                </div>
                <div className="live-pill">
                  <i /> BOARD {boardId} · LIVE
                </div>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  aria-label="Ton umschalten"
                  title={soundEnabled ? 'Ton aus' : 'Ton an'}
                >
                  {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                </button>
              </header>

              <section className="player-panel">
                <div
                  className={`player-card red ${
                    activePlayer === 1 || winner === 1 ? 'active' : ''
                  }`}
                >
                  {winner === 1 && <div className="player-status">🏆 SIEGER</div>}
                  <div className="player-name">
                    <Mark player={1} playerName={p1Name} />
                    <span className={`player-name-text ${p1Name.length > 14 ? 'is-long' : ''}`}>
                      {p1Name.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="versus">VS</div>

                <div
                  className={`player-card yellow ${
                    activePlayer === 2 || winner === 2 ? 'active' : ''
                  }`}
                >
                  {winner === 2 && <div className="player-status">🏆 SIEGER</div>}
                  <div className="player-name">
                    <Mark player={2} playerName={p2Name} />
                    <span className={`player-name-text ${p2Name.length > 14 ? 'is-long' : ''}`}>
                      {p2Name.toUpperCase()}
                    </span>
                  </div>
                </div>
              </section>

              <section className={`status-strip ${justRotated ? 'rotating-flash' : ''}`}>
                <div>
                  <span className="rotate-symbol">↻</span>
                  <span>
                    <small>NÄCHSTER ZAHLENWECHSEL (1–20)</small>
                    {rotationBanner ? (
                      <strong className="text-xs text-cyan-200">{rotationBanner}</strong>
                    ) : (
                      <>
                        IN <strong>{turnsUntilRotation}</strong>{' '}
                        {turnsUntilRotation === 1 ? 'AUFNAHME' : 'AUFNAHMEN'}
                      </>
                    )}
                  </span>
                </div>
                <div className="dart-tracker">
                  <span>WÜRFE</span>
                  {[0, 1, 2].map((dart) => (
                    <i
                      key={dart}
                      className={
                        dart < darts ? 'used' : dart === darts && !winner ? 'current' : ''
                      }
                    />
                  ))}
                  <b>{Math.min(darts, 3)}/3</b>
                </div>
              </section>

              {/* Sieger / Remis Banner */}
              {winner && (
                <div className="mx-[22px] mb-3 p-4 rounded-xl bg-gradient-to-r from-red-500/20 via-amber-500/20 to-yellow-500/20 border-2 border-yellow-400 text-center space-y-3">
                  <div className="flex items-center justify-center gap-2 text-yellow-300 font-black text-xl uppercase tracking-wide">
                    <Trophy className="w-6 h-6" />
                    <span>
                      {winner === 'draw'
                        ? 'Unentschieden – Alle 42 Felder voll!'
                        : `4 IN EINER REIHE! ${winnerName?.toUpperCase()} GEWINNT!`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={undo}
                      className="min-h-[46px] px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 border border-white/10"
                    >
                      <RotateCcw className="w-4 h-4" /> Letzten Wurf korrigieren
                    </button>
                    <button
                      type="button"
                      onClick={() => startNewGame(p1Name, p2Name, 'random')}
                      className="min-h-[46px] px-5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-black uppercase tracking-wider"
                    >
                      🔄 Revanche starten
                    </button>
                  </div>
                </div>
              )}

              <section className="board-section">
                <div className="board-label">
                  <span>SPIELFELD · 1 TREFFER = 1 CHIP</span>
                  <small>Segment antippen, um Chip einzuwerfen</small>
                </div>
                <GameGrid
                  board={board}
                  targets={columnTargets}
                  winningLine={winningLine}
                  justRotated={justRotated}
                  p1Name={p1Name}
                  p2Name={p2Name}
                  onColumn={recordHit}
                  interactive={!winner && darts < 3}
                />
              </section>

              <footer className="actions">
                <button
                  type="button"
                  onClick={undo}
                  disabled={!history.length}
                  className="secondary"
                >
                  <Icon name="undo" />
                  <span>
                    <small>LETZTEN WURF</small>ZURÜCK
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleMiss}
                  disabled={Boolean(winner) || darts >= 3}
                  className="miss"
                >
                  <Icon name="miss" />
                  <span>
                    <small>DART</small>DANEBEN
                  </span>
                </button>
                <button
                  type="button"
                  onClick={finishTurn}
                  disabled={Boolean(winner)}
                  className="primary"
                >
                  <span>
                    <small>AUFNAHME</small>ABSCHLIESSEN
                  </span>
                  <Icon name="next" />
                </button>
              </footer>
            </main>
          ) : (
            <main className="arena-shell">
              <div className="arena-glow glow-one" />
              <div className="arena-glow glow-two" />
              <header className="arena-header">
                <div className="brand arena-brand">
                  <span className="brand-icon">
                    <span />
                    <span />
                    <span />
                    <span />
                  </span>
                  <div>
                    <strong>DARTS</strong>
                    <span>CONNECT 4</span>
                  </div>
                </div>
                <div className="round-label">
                  BOARD {boardId} <i /> AUFNAHME {turns + 1}
                </div>
                <div className="arena-live">
                  <i /> LIVE
                </div>
              </header>

              <section className="arena-content">
                <div
                  className={`arena-player p1 ${
                    activePlayer === 1 || winner === 1 ? 'active' : ''
                  }`}
                >
                  <div className="portrait">{getShortName(p1Name)}</div>
                  <h2>{p1Name.toUpperCase()}</h2>
                  {winner === 1 && <div className="turn-badge">🏆 SIEGER!</div>}
                  <div className="large-mark">
                    <Mark player={1} playerName={p1Name} />
                  </div>
                </div>

                <div className="arena-board">
                  <div className="next-change">
                    {winner ? (
                      <strong>
                        {winner === 'draw'
                          ? '🤝 UNENTSCHIEDEN!'
                          : `🏆 ${winnerName?.toUpperCase()} GEWINNT!`}
                      </strong>
                    ) : (
                      <>
                        <span>↻</span> NEUE ZAHLEN IN <strong>{turnsUntilRotation}</strong>{' '}
                        {turnsUntilRotation === 1 ? 'AUFNAHME' : 'AUFNAHMEN'}
                      </>
                    )}
                  </div>
                  <GameGrid
                    board={board}
                    targets={columnTargets}
                    winningLine={winningLine}
                    justRotated={justRotated}
                    p1Name={p1Name}
                    p2Name={p2Name}
                  />
                  <div className="arena-rule">
                    <i /> 4 IN EINER REIHE GEWINNT
                  </div>
                </div>

                <div
                  className={`arena-player p2 ${
                    activePlayer === 2 || winner === 2 ? 'active' : ''
                  }`}
                >
                  <div className="portrait">{getShortName(p2Name)}</div>
                  <h2>{p2Name.toUpperCase()}</h2>
                  {winner === 2 && <div className="turn-badge">🏆 SIEGER!</div>}
                  <div className="large-mark">
                    <Mark player={2} playerName={p2Name} />
                  </div>
                </div>
              </section>

              <footer className="arena-footer">
                <span>DARTS FUN ARENA</span>
                <p>
                  <i /> JEDER TREFFER ZÄHLT ALS EIN CHIP · ZAHLENWECHSEL ALLE 3 AUFNAHMEN
                </p>
                <span>CONNECT 4</span>
              </footer>
            </main>
          )}
        </div>

        {/* Setup / Neues Spiel Modal */}
        {showSetup && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-[#0d1822] border border-cyan-500/30 p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h2 className="text-xl font-black uppercase tracking-wide text-white">
                    Darts Connect 4 starten
                  </h2>
                  <p className="text-xs text-slate-400">
                    7×6 Schwerkraft-Gitter · Zahlenwechsel alle 3 Aufnahmen (1–20)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSetup(false)}
                  className="w-10 h-10 rounded-lg bg-white/10 text-slate-300 hover:text-white flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-red-400">
                    Spieler 1 (Rot)
                  </label>
                  <input
                    type="text"
                    value={setupP1}
                    onChange={(e) => setSetupP1(e.target.value)}
                    list="connect4-players-list"
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#071018] border border-white/15 text-white text-sm font-bold focus:outline-none focus:border-red-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-yellow-300">
                    Spieler 2 (Gelb)
                  </label>
                  <input
                    type="text"
                    value={setupP2}
                    onChange={(e) => setSetupP2(e.target.value)}
                    list="connect4-players-list"
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#071018] border border-white/15 text-white text-sm font-bold focus:outline-none focus:border-yellow-400"
                  />
                </div>
                <datalist id="connect4-players-list">
                  {validPlayers.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Monitor / Board
                </label>
                <select
                  value={boardId}
                  onChange={(e) => setBoardId(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl bg-[#071018] border border-white/15 text-white text-sm font-bold"
                >
                  {['01', '02', '03', '04', '05'].map((b) => (
                    <option key={b} value={b}>
                      Board {b} (TV)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Dices className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Wer beginnt das Match?</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'random' as const, label: '🎲 Zufall (50/50)' },
                    { id: 1 as const, label: 'Rot beginnt' },
                    { id: 2 as const, label: 'Gelb beginnt' },
                  ].map((opt) => (
                    <button
                      key={String(opt.id)}
                      type="button"
                      onClick={() => setSetupStarter(opt.id)}
                      className={`min-h-[46px] px-2 rounded-xl border text-xs font-black transition-all ${
                        setupStarter === opt.id
                          ? 'bg-yellow-400 text-slate-950 border-yellow-300'
                          : 'bg-[#071018] text-slate-300 border-white/15'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => startNewGame()}
                className="w-full min-h-[54px] rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 hover:brightness-105 text-slate-950 font-black text-sm uppercase tracking-wider"
              >
                🟡🔴 Neues Connect-4-Spiel starten
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
