'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Dices,
  ExternalLink,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Player } from '@/lib/data';
import { getBoardNumberFromSessionName } from '@/lib/session';
import {
  getBoardDisplayName,
  getPlayerBySlug,
  getPlayerSlug,
  isPlayerSlug,
  isValidBoardId,
} from '@/lib/playerSlugs';
import { parseConnect4Target } from '@/components/HolographicConnect4Cockpit';
import EventRankingButton from '@/components/EventRankingButton';
import '@/components/SpecialGameHeader.css';
import './connect4.css';

export type Connect4PlayerId = 1 | 2;
export type Connect4Cell = Connect4PlayerId | null;

interface Connect4Coord {
  row: number;
  col: number;
}

interface Connect4Snapshot {
  board: Connect4Cell[][];
  activePlayer: Connect4PlayerId;
  darts: number;
  turns: number;
  columnTargets: string[];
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

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateRandomColumnTargets(previous?: Array<string | number>): string[] {
  const numbers = shuffleArray(Array.from({ length: 20 }, (_, i) => i + 1));
  const usedBaseNumbers = new Set<number>();
  const picked: string[] = [];

  // 1–2 Doppel-Segmente
  const doubleCount = Math.random() < 0.45 ? 2 : 1;
  for (const num of numbers) {
    if (picked.length >= doubleCount) break;
    usedBaseNumbers.add(num);
    picked.push(`D${num}`);
  }

  // 1 Triple-Segment (mit abweichender Grundzahl)
  const tripleCandidates = shuffleArray(numbers.filter((n) => !usedBaseNumbers.has(n)));
  if (tripleCandidates.length > 0) {
    const tNum = tripleCandidates[0];
    usedBaseNumbers.add(tNum);
    picked.push(`T${tNum}`);
  }

  // Bull oder Single Bull (gelegentlich auch beide)
  const bullRoll = Math.random();
  if (bullRoll < 0.42) {
    picked.push('BULL');
  } else if (bullRoll < 0.84) {
    picked.push('S-BULL');
  } else {
    picked.push('BULL', 'S-BULL');
  }

  // Restliche Spalten mit klassischen Single-Segmenten (1–20) auffüllen
  const singleCandidates = shuffleArray(numbers.filter((n) => !usedBaseNumbers.has(n)));
  for (const sNum of singleCandidates) {
    if (picked.length >= COLS) break;
    picked.push(String(sNum));
  }

  const next = shuffleArray(picked.slice(0, COLS));
  if (
    previous &&
    previous.length === COLS &&
    previous.every((v, idx) => String(v).toUpperCase() === next[idx])
  ) {
    return [...next.slice(1), next[0]];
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
  name: 'undo' | 'miss';
  size?: number;
}) {
  const paths = {
    undo: <path d="M9 7 4 12l5 5M5 12h8a6 6 0 1 1 0 12h-2" />,
    miss: <path d="m6 6 12 12M18 6 6 18" />,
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
      <span className="chip-medallion">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={player === 1 ? '/logo.png' : '/images/arena/darts-fun-arena-logo.jpg'}
          alt=""
          className={`chip-logo ${player === 1 ? 'chip-logo-lions' : 'chip-logo-arena'}`}
          draggable={false}
        />
      </span>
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
  targets: string[];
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
        const parsed = parseConnect4Target(target);
        return (
          <button
            type="button"
            className={`column-head target-${parsed.kind} ${isFull ? 'col-full' : ''} ${
              justRotated ? 'just-rotated' : ''
            }`}
            key={`target-${column}-${parsed.raw}`}
            onClick={() => onColumn?.(column)}
            disabled={!interactive || isFull}
            aria-label={`Treffer auf ${parsed.kicker} ${parsed.label} eintragen`}
          >
            <span className="target-kicker">{isFull ? 'VOLL' : parsed.kicker}</span>
            <strong className={parsed.kind === 'sbull' || parsed.kind === 'bull' ? 'is-text-target' : ''}>
              {parsed.label}
            </strong>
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

  const sessionBoardNum = getBoardNumberFromSessionName(currentUser?.name);
  const rawUserSlug = currentUser?.name ? getPlayerSlug(currentUser.name) : null;
  const validUserSlug = rawUserSlug && isPlayerSlug(rawUserSlug) ? rawUserSlug : null;

  const [gamePhase, setGamePhase] = useState<'setup' | 'playing'>('setup');
  const [sessionId, setSessionId] = useState<string>(
    () => `connect4-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );
  const [p1Name, setP1Name] = useState<string>(defaultP1);
  const [p2Name, setP2Name] = useState<string>(defaultP2);
  const [boardId, setBoardId] = useState<string>(
    () => sessionBoardNum || validUserSlug || '1'
  );

  const handleSelectBoard = (nextBoard: string) => {
    if (nextBoard !== boardId && gamePhase === 'playing') {
      sendStandbySignal(boardId, sessionId);
    }
    setBoardId(nextBoard);
    try {
      localStorage.setItem('lions_tablet_board', nextBoard);
      localStorage.setItem('lions_active_board', nextBoard);
      const url = new URL(window.location.href);
      url.searchParams.set('board', nextBoard);
      window.history.replaceState({}, '', url.toString());
    } catch {}
  };
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [boardMenuOpen, setBoardMenuOpen] = useState<boolean>(false);
  const boardMenuRef = useRef<HTMLDivElement | null>(null);

  const isAdmin = currentUser?.role === 'admin';
  const canSelectBoard = !sessionBoardNum || isAdmin;
  const userPlayer = validUserSlug ? getPlayerBySlug(validUserSlug) : null;

  useEffect(() => {
    if (!boardMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (boardMenuRef.current && !boardMenuRef.current.contains(e.target as Node)) {
        setBoardMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [boardMenuOpen]);

  const [board, setBoard] = useState<Connect4Cell[][]>(() => createEmptyBoard());
  const [activePlayer, setActivePlayer] = useState<Connect4PlayerId>(1);
  const [darts, setDarts] = useState<number>(0);
  const [turns, setTurns] = useState<number>(0);
  const [columnTargets, setColumnTargets] = useState<string[]>(() => [
    '18',
    'D16',
    '12',
    'BULL',
    'T20',
    '7',
    '15',
  ]);
  const [winner, setWinner] = useState<Connect4PlayerId | 'draw' | null>(null);
  const [winningLine, setWinningLine] = useState<Connect4Coord[]>([]);
  const [history, setHistory] = useState<Connect4Snapshot[]>([]);
  const [justRotated, setJustRotated] = useState<boolean>(false);
  const [rotationBanner, setRotationBanner] = useState<string | null>(null);

  // Setup State
  const [setupP1, setSetupP1] = useState<string>(defaultP1);
  const [setupP2, setSetupP2] = useState<string>(defaultP2);
  const [setupStarter, setSetupStarter] = useState<'random' | 1 | 2>('random');

  // Crash- & Wisch-Schutz
  const [cachedResume, setCachedResume] = useState<any | null>(null);

  const boardIdRef = useRef(boardId);
  const sessionIdRef = useRef(sessionId);
  const gamePhaseRef = useRef(gamePhase);

  useEffect(() => {
    boardIdRef.current = boardId;
  }, [boardId]);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    gamePhaseRef.current = gamePhase;
  }, [gamePhase]);

  const sendStandbySignal = useCallback((bId?: string, sId?: string) => {
    const targetBoard = bId || boardIdRef.current;
    const targetSession = sId || sessionIdRef.current;
    try {
      const idlePayload = {
        boardId: targetBoard,
        sessionId: targetSession,
        status: 'idle' as const,
        gameType: 'idle' as const,
        reset: true,
        updatedAt: Date.now(),
      };
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const bc = new BroadcastChannel(`lions_board_live_sync_${targetBoard}`);
        bc.postMessage(idlePayload);
        bc.close();
      }
      localStorage.setItem(`lions_board_live_sync_${targetBoard}`, JSON.stringify(idlePayload));

      const payloadStr = JSON.stringify(idlePayload);
      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        navigator.sendBeacon('/api/live/board', new Blob([payloadStr], { type: 'application/json' }));
      } else {
        fetch('/api/live/board', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payloadStr,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {}
  }, []);

  useEffect(() => {
    const handleUnload = () => {
      if (gamePhaseRef.current === 'playing') {
        sendStandbySignal();
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
      if (gamePhaseRef.current === 'playing') {
        sendStandbySignal();
      }
    };
  }, [sendStandbySignal]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (sessionBoardNum) {
      setBoardId(sessionBoardNum);
    } else {
      const params = new URLSearchParams(window.location.search);
      const urlBoard = params.get('board')?.trim().toLowerCase();
      if (urlBoard && isValidBoardId(urlBoard)) {
        setBoardId(urlBoard);
      } else if (validUserSlug) {
        setBoardId(validUserSlug);
      } else {
        try {
          const savedBoard = localStorage.getItem('lions_tablet_board')?.trim().toLowerCase();
          if (savedBoard && isValidBoardId(savedBoard)) {
            setBoardId(savedBoard);
          }
        } catch {}
      }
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
  }, [sessionBoardNum, validUserSlug]);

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

  const boardDisplayName = getBoardDisplayName(boardId);

  // Echtzeit-Broadcast an externen TV-Monitor (/api/live/board + BroadcastChannel + 10s Voll-Snapshot-Heartbeat)
  useEffect(() => {
    if (gamePhase !== 'playing') return;

    const pushPayload = () => {
      const payload = {
        boardId,
        sessionId,
        status: winner ? ('completed' as const) : ('playing' as const),
        gameType: 'connect4' as const,
        gameTitle: 'Darts Connect 4',
        p1Name,
        p2Name,
        activePlayer,
        currentRound: turns + 1,
        winner: winner === 1 ? p1Name : winner === 2 ? p2Name : winner === 'draw' ? 'Unentschieden' : undefined,
        connect4Data: {
          p1Name,
          p2Name,
          board,
          activePlayer,
          darts,
          turns,
          columnTargets,
          winner,
          winningLine,
          justRotated,
        },
        updatedAt: Date.now(),
      };

      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(`lions_board_live_sync_${boardId}`);
          bc.postMessage(payload);
          bc.close();
        }
        localStorage.setItem(`lions_board_live_sync_${boardId}`, JSON.stringify(payload));
        fetch('/api/live/board', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {});
      } catch {}
    };

    pushPayload();
    const interval = setInterval(pushPayload, 10000);
    return () => clearInterval(interval);
  }, [
    gamePhase,
    boardId,
    sessionId,
    p1Name,
    p2Name,
    board,
    activePlayer,
    darts,
    turns,
    columnTargets,
    winner,
    winningLine,
    justRotated,
  ]);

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

  const advanceAfterDart = (nextBoard: Connect4Cell[][], wasHit: boolean) => {
    const nextDarts = darts + 1;

    if (nextDarts < 3) {
      setBoard(nextBoard);
      setDarts(nextDarts);
      setRotationBanner(null);
      triggerSound(wasHit ? 'drop' : 'miss');
      return;
    }

    // Nach 3 Eingaben automatisch Zug beenden und zum Gegner wechseln
    const nextTurns = turns + 1;
    setBoard(nextBoard);
    setDarts(0);
    setActivePlayer((v) => (v === 1 ? 2 : 1));
    setTurns(nextTurns);

    // Nach jeder 3. gespielten Aufnahme: 7 neue Zufallsziele (Single, Doppel, Triple, Single Bull & Bull)
    if (nextTurns > 0 && nextTurns % TURNS_PER_ROTATION === 0) {
      const freshTargets = generateRandomColumnTargets(columnTargets);
      setColumnTargets(freshTargets);
      setJustRotated(true);
      setRotationBanner('🔄 ZIELWECHSEL! Neue Segmente (inkl. Doppel, Triple & Bull)!');
      triggerSound(wasHit ? 'drop' : 'miss');
      setTimeout(() => triggerSound('rotate'), 140);
      setTimeout(() => setJustRotated(false), 750);
    } else {
      setRotationBanner(null);
      triggerSound(wasHit ? 'drop' : 'miss');
    }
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
    if (winLine) {
      setBoard(nextBoard);
      setDarts((v) => v + 1);
      setRotationBanner(null);
      setWinner(activePlayer);
      setWinningLine(winLine);
      triggerSound('win');
      return;
    }

    if (isBoardFull(nextBoard)) {
      setBoard(nextBoard);
      setDarts((v) => v + 1);
      setRotationBanner(null);
      setWinner('draw');
      setWinningLine([]);
      triggerSound('win');
      return;
    }

    advanceAfterDart(nextBoard, true);
  };

  const handleMiss = () => {
    if (winner || darts >= 3) return;
    pushHistory();
    advanceAfterDart(board, false);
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
    setRotationBanner(null);
    setJustRotated(false);
    setHistory((items) => items.slice(0, -1));
  };

  const startNewGame = (
    name1 = setupP1.trim() || 'Sebastian',
    name2 = setupP2.trim() || 'Dirk',
    starterChoice = setupStarter
  ) => {
    const starter: Connect4PlayerId =
      starterChoice === 'random' ? (Math.random() < 0.5 ? 1 : 2) : starterChoice;
    const freshTargets = generateRandomColumnTargets();
    setSessionId(`connect4-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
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
    setGamePhase('playing');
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
    setSessionId(`connect4-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setP1Name(cachedResume.p1Name || defaultP1);
    setP2Name(cachedResume.p2Name || defaultP2);
    if (cachedResume.boardId && isValidBoardId(cachedResume.boardId) && !sessionBoardNum) {
      setBoardId(cachedResume.boardId);
    }
    setBoard(cachedResume.board);
    setActivePlayer(cachedResume.activePlayer || 1);
    setDarts(cachedResume.darts || 0);
    setTurns(cachedResume.turns || 0);
    setColumnTargets(
      Array.isArray(cachedResume.columnTargets) && cachedResume.columnTargets.length === COLS
        ? cachedResume.columnTargets.map(String)
        : generateRandomColumnTargets()
    );
    setWinner(null);
    setWinningLine([]);
    setHistory([]);
    setCachedResume(null);
    setGamePhase('playing');
  };

  const discardCached = () => {
    setCachedResume(null);
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {}
  };

  const winnerName = winner === 1 ? p1Name : winner === 2 ? p2Name : null;

  const renderTabletHeader = (extraClass = '') => (
    <header className={`tablet-header ${extraClass}`.trim()}>
      <div className="flex items-center gap-3 min-w-0">
        <Link
          href={`/special?board=${boardId}`}
          className="sgh-icon-btn"
          aria-label="Zurück zur Event-Arena"
          title="Zurück zur Event-Arena"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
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
      </div>

      <div className="ml-auto flex items-center gap-2 flex-wrap">
        <div className="sgh-monitor-wrap" ref={boardMenuRef}>
          <button
            type="button"
            className="sgh-pill"
            onClick={() => setBoardMenuOpen((v) => !v)}
            aria-expanded={boardMenuOpen}
            title={`Aktives Tablet / Monitor: ${boardDisplayName}`}
          >
            <span className="sgh-dot sgh-dot-mint" />
            <span className="sgh-pill-label">{boardDisplayName}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                boardMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {boardMenuOpen && (
            <div className="sgh-dropdown" role="dialog" aria-label="Tablet / Monitor Übersicht">
              <div className="sgh-dropdown-title">
                {canSelectBoard ? 'Tablet / Monitor wählen' : 'Gekoppeltes Tablet / Monitor'}
              </div>

              {canSelectBoard ? (
                <div className="sgh-monitor-grid">
                  {userPlayer && (
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectBoard(userPlayer.slug);
                        setBoardMenuOpen(false);
                      }}
                      className={`sgh-monitor-opt personal ${
                        boardId === userPlayer.slug ? 'active' : ''
                      }`}
                    >
                      👤 Mein Monitor ({userPlayer.slug.toUpperCase()})
                    </button>
                  )}
                  {['1', '2', '3', '4', '5'].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => {
                        handleSelectBoard(b);
                        setBoardMenuOpen(false);
                      }}
                      className={`sgh-monitor-opt ${boardId === b ? 'active' : ''}`}
                    >
                      Board {b}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="sgh-dropdown-note">
                  Automatisch gekoppelt mit <strong>{boardDisplayName}</strong>.
                </div>
              )}

              <Link
                href={`/live/${boardId}`}
                target="_blank"
                className="sgh-tv-link"
                onClick={() => setBoardMenuOpen(false)}
              >
                <span>TV-Monitor ({boardDisplayName}) öffnen</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        <div
          className="sgh-pill"
          title={
            isAdmin
              ? `Angemeldet als ${currentUser?.name || 'Admin'} · Admin-Zugang`
              : `Angemeldet als ${currentUser?.name || 'Spieler'} · Normaler Spieler`
          }
        >
          <span className={`sgh-dot ${isAdmin ? 'sgh-dot-mint' : 'sgh-dot-player'}`} />
          <span className="sgh-pill-label">{isAdmin ? 'Admin-Zugang' : 'Spieler'}</span>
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
      </div>
    </header>
  );

  return (
    <div className="connect4-scope">
      <div className="app">
        {gamePhase === 'setup' ? (
          <div className="tablet-preview">
            <div className="tablet-shell">
              {renderTabletHeader()}
              <section className="px-4 sm:px-6 py-5 sm:py-7 space-y-5">
            {/* Wiederherstellungs-Dialog */}
            {cachedResume && (
              <div className="rounded-2xl p-4 sm:p-5 bg-cyan-500/15 border border-cyan-400/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                    ⚠️ Unterbrochenes Connect-4-Spiel gefunden!
                  </div>
                  <div className="text-xs sm:text-sm text-slate-200 mt-1">
                    {cachedResume.p1Name} vs. {cachedResume.p2Name} · Aufnahme{' '}
                    {cachedResume.turns + 1}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={resumeCached}
                    className="flex-1 sm:flex-initial min-h-[52px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black"
                  >
                    ▶ Spiel jetzt fortsetzen
                  </button>
                  <button
                    type="button"
                    onClick={discardCached}
                    className="min-h-[52px] px-4 rounded-xl bg-red-950/80 border border-red-500/50 text-red-200 text-xs font-bold"
                  >
                    ✕ Verwerfen
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-[#0d1822] border border-cyan-500/30 p-6 sm:p-8 space-y-6 shadow-2xl">
              <div className="border-b border-white/10 pb-4">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-yellow-400">
                  DARTS FUN ARENA · TABLET-COCKPIT
                </span>
                <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wide text-white mt-1">
                  Darts Connect 4 einrichten
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  Spielpaarung festlegen (7×6 Schwerkraft-Gitter, automatischer Zugwechsel nach 3
                  Würfen, Zielwechsel inkl. Doppel, Triple &amp; Bull alle 3 Aufnahmen) – der
                  gekoppelte Monitor ({boardDisplayName}) aktualisiert sich automatisch.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-red-400 flex items-center gap-2">
                    <Mark player={1} playerName="Spieler 1" className="!w-6" />
                    <span>Spieler 1 (Rot · Lions)</span>
                  </label>
                  <input
                    type="text"
                    value={setupP1}
                    onChange={(e) => setSetupP1(e.target.value)}
                    list="connect4-players-list"
                    className="w-full min-h-[54px] px-4 rounded-xl bg-[#071018] border border-white/15 text-white text-base font-bold focus:outline-none focus:border-red-400"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-yellow-300 flex items-center gap-2">
                    <Mark player={2} playerName="Spieler 2" className="!w-6" />
                    <span>Spieler 2 (Gelb · Darts Fun Arena)</span>
                  </label>
                  <input
                    type="text"
                    value={setupP2}
                    onChange={(e) => setSetupP2(e.target.value)}
                    list="connect4-players-list"
                    className="w-full min-h-[54px] px-4 rounded-xl bg-[#071018] border border-white/15 text-white text-base font-bold focus:outline-none focus:border-yellow-400"
                  />
                </div>
                <datalist id="connect4-players-list">
                  {validPlayers.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Dices className="w-4 h-4 text-yellow-400" />
                  <span>Wer beginnt das Match?</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'random' as const, label: '🎲 Zufall (50/50)' },
                    { id: 1 as const, label: setupP1.trim() || 'Rot beginnt' },
                    { id: 2 as const, label: setupP2.trim() || 'Gelb beginnt' },
                  ].map((opt) => (
                    <button
                      key={String(opt.id)}
                      type="button"
                      onClick={() => setSetupStarter(opt.id)}
                      className={`min-h-[52px] px-3 rounded-xl border text-xs sm:text-sm font-black transition-all truncate ${
                        setupStarter === opt.id
                          ? 'bg-yellow-400 text-slate-950 border-yellow-300'
                          : 'bg-[#071018] text-slate-300 border-white/15 hover:border-white/30'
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
                className="w-full min-h-[60px] rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 hover:brightness-105 text-slate-950 font-black text-base uppercase tracking-wider shadow-lg shadow-amber-500/20"
              >
                🟡🔴 Connect-4-Match starten
              </button>
            </div>
              </section>
            </div>
          </div>
        ) : (
          <div className="tablet-preview">
            <main className="tablet-shell">
              {renderTabletHeader()}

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
                    <small>NÄCHSTER ZIELWECHSEL</small>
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
                  <EventRankingButton
                    sessionId={sessionId}
                    gameType="connect4"
                    gameTitle="Darts Connect 4"
                    boardId={boardId}
                    participants={[p1Name, p2Name]}
                    winners={winner === 1 ? [p1Name] : winner === 2 ? [p2Name] : []}
                    isTeamGame={false}
                    summary={`4 in einer Reihe in Aufnahme ${turns + 1}`}
                  />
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
              </footer>
            </main>
          </div>
        )}
      </div>
    </div>
  );
}
