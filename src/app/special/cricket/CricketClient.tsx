'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dices, RotateCcw, Trophy } from 'lucide-react';
import type { Player } from '@/lib/data';
import { getBoardNumberFromSessionName } from '@/lib/session';
import {
  getBoardDisplayName,
  getPlayerSlug,
  isPlayerSlug,
  isValidBoardId,
} from '@/lib/playerSlugs';
import SpecialGameHeader from '@/components/SpecialGameHeader';
import EventRankingButton from '@/components/EventRankingButton';
import './cricket.css';

export type CricketSegment = '20' | '19' | '18' | '17' | '16' | '15' | 'bull';
export type CricketPlayerId = 1 | 2;
export type CricketMode = 'standard' | 'cut_throat' | 'no_score';

interface CricketPlayerState {
  name: string;
  score: number;
  hits: Record<CricketSegment, number>;
  totalDarts: number;
  totalMarks: number;
}

interface CricketSnapshot {
  players: [CricketPlayerState, CricketPlayerState];
  activePlayer: CricketPlayerId;
  marksInTurn: number;
  round: number;
  turnsInRound: number;
  winner: CricketPlayerId | null;
}

interface CricketClientProps {
  players: Player[];
  currentUser?: { name?: string; role?: string; id?: number } | null;
}

const CACHE_KEY = 'lions_active_cricket_session_v1';

const SEGMENTS: CricketSegment[] = ['20', '19', '18', '17', '16', '15', 'bull'];

const SEGMENT_VALUE: Record<CricketSegment, number> = {
  '20': 20,
  '19': 19,
  '18': 18,
  '17': 17,
  '16': 16,
  '15': 15,
  bull: 25,
};

function createEmptyHits(): Record<CricketSegment, number> {
  return {
    '20': 0,
    '19': 0,
    '18': 0,
    '17': 0,
    '16': 0,
    '15': 0,
    bull: 0,
  };
}

function createFreshPlayer(name: string): CricketPlayerState {
  return {
    name,
    score: 0,
    hits: createEmptyHits(),
    totalDarts: 0,
    totalMarks: 0,
  };
}

function clonePlayers(
  list: [CricketPlayerState, CricketPlayerState]
): [CricketPlayerState, CricketPlayerState] {
  return [
    { ...list[0], hits: { ...list[0].hits } },
    { ...list[1], hits: { ...list[1].hits } },
  ];
}

function remainingOpen(player: CricketPlayerState): number {
  return SEGMENTS.filter((seg) => player.hits[seg] < 3).length;
}

function calcMpr(player: CricketPlayerState): string {
  if (player.totalDarts === 0) return '0.00';
  return ((player.totalMarks / player.totalDarts) * 3).toFixed(2);
}

function checkWinner(
  players: [CricketPlayerState, CricketPlayerState],
  mode: CricketMode,
  actor: CricketPlayerId
): CricketPlayerId | null {
  const actorIdx = actor - 1;
  const oppIdx = actor === 1 ? 1 : 0;
  const pActor = players[actorIdx];
  const pOpp = players[oppIdx];

  const actorAllClosed = SEGMENTS.every((s) => pActor.hits[s] >= 3);
  if (!actorAllClosed) return null;

  if (mode === 'no_score') return actor;
  if (mode === 'standard') {
    return pActor.score >= pOpp.score ? actor : null;
  }
  // cut_throat: wenigste Strafpunkte gewinnen
  return pActor.score <= pOpp.score ? actor : null;
}

function playCricketTone(kind: 'hit' | 'close' | 'miss' | 'win') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tone = (freq: number, offset: number, duration: number, gainVal = 0.1) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'miss' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(gainVal, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + duration);
    };
    if (kind === 'hit') {
      tone(587.33, 0, 0.09, 0.09);
    } else if (kind === 'close') {
      tone(587.33, 0, 0.08, 0.11);
      tone(880, 0.07, 0.14, 0.11);
    } else if (kind === 'win') {
      tone(523.25, 0, 0.12, 0.13);
      tone(659.25, 0.1, 0.12, 0.13);
      tone(783.99, 0.2, 0.14, 0.13);
      tone(1046.5, 0.32, 0.36, 0.15);
    } else {
      tone(190, 0, 0.1, 0.07);
    }
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {}
}

function Icon({
  name,
  size = 20,
}: {
  name: 'undo' | 'skip' | 'close';
  size?: number;
}) {
  const paths = {
    undo: (
      <>
        <path d="M9 7 4 12l5 5" />
        <path d="M5 12h8a6 6 0 1 1 0 12" transform="translate(0 -6)" />
      </>
    ),
    skip: (
      <>
        <path d="m5 5 9 7-9 7V5Z" />
        <path d="M18 5v14" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      {paths[name]}
    </svg>
  );
}

function Mark({
  hits,
  closed = false,
  large = false,
}: {
  hits: number;
  closed?: boolean;
  large?: boolean;
}) {
  const visibleHits = Math.min(hits, 3);
  return (
    <span
      className={`mark mark-${visibleHits} ${closed ? 'mark-closed' : ''} ${
        large ? 'mark-large' : ''
      }`}
      aria-label={`${visibleHits} von 3 Treffern`}
    >
      {visibleHits > 0 && <i className="mark-stroke mark-stroke-a" />}
      {visibleHits > 1 && <i className="mark-stroke mark-stroke-b" />}
      {visibleHits > 2 && <i className="mark-ring" />}
    </span>
  );
}

export default function CricketClient({ players: dbPlayers, currentUser }: CricketClientProps) {
  const validPlayers = useMemo(
    () => dbPlayers.filter((p) => !p.name.startsWith('Board ')),
    [dbPlayers]
  );

  const defaultP1 = useMemo(() => {
    const match = validPlayers.find(
      (p) => p.name.trim().toLowerCase() === currentUser?.name?.trim().toLowerCase()
    );
    return match?.name || validPlayers[0]?.name || 'Mara Voss';
  }, [validPlayers, currentUser]);

  const defaultP2 = useMemo(() => {
    const second = validPlayers.find((p) => p.name !== defaultP1);
    return second?.name || 'Jonas Kern';
  }, [validPlayers, defaultP1]);

  const sessionBoardNum = getBoardNumberFromSessionName(currentUser?.name);
  const rawUserSlug = currentUser?.name ? getPlayerSlug(currentUser.name) : null;
  const validUserSlug = rawUserSlug && isPlayerSlug(rawUserSlug) ? rawUserSlug : null;

  const [gamePhase, setGamePhase] = useState<'setup' | 'playing'>('setup');
  const [sessionId, setSessionId] = useState<string>(
    () => `cricket-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );
  const [mode, setMode] = useState<CricketMode>('standard');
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
  const [players, setPlayers] = useState<[CricketPlayerState, CricketPlayerState]>(() => [
    createFreshPlayer(defaultP1),
    createFreshPlayer(defaultP2),
  ]);
  const [activePlayer, setActivePlayer] = useState<CricketPlayerId>(1);
  const [marksInTurn, setMarksInTurn] = useState<number>(0);
  const [round, setRound] = useState<number>(1);
  const [turnsInRound, setTurnsInRound] = useState<number>(0);
  const [winner, setWinner] = useState<CricketPlayerId | null>(null);
  const [history, setHistory] = useState<CricketSnapshot[]>([]);

  // Setup State
  const [setupP1, setSetupP1] = useState<string>(defaultP1);
  const [setupP2, setSetupP2] = useState<string>(defaultP2);
  const [setupStarter, setSetupStarter] = useState<'random' | 1 | 2>('random');
  const [starterNotice, setStarterNotice] = useState<string | null>(null);

  // Crash- & Wisch-Schutz (localStorage Auto-Resume)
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
        if (
          parsed &&
          !parsed.winner &&
          Array.isArray(parsed.players) &&
          parsed.players.length === 2 &&
          (parsed.players[0].totalDarts > 0 || parsed.players[1].totalDarts > 0)
        ) {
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
    if (players[0].totalDarts > 0 || players[1].totalDarts > 0) {
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            mode,
            boardId,
            players,
            activePlayer,
            marksInTurn,
            round,
            turnsInRound,
            winner,
            updatedAt: Date.now(),
          })
        );
      } catch {}
    }
  }, [mode, boardId, players, activePlayer, marksInTurn, round, turnsInRound, winner]);

  const modeLabel =
    mode === 'standard'
      ? 'Standard Cricket'
      : mode === 'cut_throat'
      ? 'Cut-Throat'
      : 'No Score';

  const boardDisplayName = getBoardDisplayName(boardId);

  // Echtzeit-Broadcast an externen TV-Monitor (/api/live/board + BroadcastChannel + 10s Voll-Snapshot-Heartbeat)
  useEffect(() => {
    if (gamePhase !== 'playing') return;

    const pushPayload = () => {
      const payload = {
        boardId,
        sessionId,
        status: winner ? ('completed' as const) : ('playing' as const),
        gameType: 'cricket' as const,
        gameTitle: `Darts Cricket · ${modeLabel}`,
        p1Name: players[0].name,
        p2Name: players[1].name,
        activePlayer,
        gameMode: mode,
        scoreP1: players[0].score,
        scoreP2: players[1].score,
        currentRound: round,
        winner: winner ? players[winner - 1].name : undefined,
        cricketData: {
          mode,
          modeLabel,
          boardId,
          round,
          activePlayer,
          marksInTurn,
          dartsUsedInTurn: marksInTurn,
          winner,
          players,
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
    mode,
    modeLabel,
    players,
    activePlayer,
    marksInTurn,
    round,
    winner,
  ]);

  const active = players[activePlayer - 1];

  const saveHistory = () => {
    setHistory((items) => [
      ...items.slice(-49),
      {
        players: clonePlayers(players),
        activePlayer,
        marksInTurn,
        round,
        turnsInRound,
        winner,
      },
    ]);
  };

  const addHit = (segment: CricketSegment) => {
    if (winner || marksInTurn >= 9) return;
    const isClosed = players.every((p) => p.hits[segment] >= 3);
    if (isClosed) return;

    saveHistory();
    const playerIndex = activePlayer - 1;
    const opponentIndex = activePlayer === 1 ? 1 : 0;

    const next = clonePlayers(players);
    const prevHits = next[playerIndex].hits[segment];
    const totalAfter = prevHits + 1;
    const scoringMarks = Math.max(0, totalAfter - 3);

    next[playerIndex].hits[segment] = Math.min(3, totalAfter);
    if (marksInTurn === 0) {
      next[playerIndex].totalDarts += 3;
    }
    next[playerIndex].totalMarks += 1;

    if (scoringMarks > 0 && next[opponentIndex].hits[segment] < 3) {
      if (mode === 'standard') {
        next[playerIndex].score += scoringMarks * SEGMENT_VALUE[segment];
      } else if (mode === 'cut_throat') {
        next[opponentIndex].score += scoringMarks * SEGMENT_VALUE[segment];
      }
    }

    const nowClosed = next[0].hits[segment] >= 3 && next[1].hits[segment] >= 3;
    const maybeWinner = checkWinner(next, mode, activePlayer);

    setPlayers(next);
    setMarksInTurn((v) => v + 1);
    setStarterNotice(null);

    if (maybeWinner) {
      setWinner(maybeWinner);
      playCricketTone('win');
    } else if (nowClosed || (prevHits < 3 && next[playerIndex].hits[segment] >= 3)) {
      playCricketTone('close');
    } else {
      playCricketTone('hit');
    }
  };

  const handleMiss = () => {
    if (winner || marksInTurn > 0) return;
    saveHistory();
    const next = clonePlayers(players);
    next[activePlayer - 1].totalDarts += 3;
    setPlayers(next);
    const nextTurns = turnsInRound + 1;
    if (nextTurns >= 2) {
      setRound((r) => r + 1);
      setTurnsInRound(0);
    } else {
      setTurnsInRound(nextTurns);
    }
    setActivePlayer((v) => (v === 1 ? 2 : 1));
    setMarksInTurn(0);
    setStarterNotice(null);
    playCricketTone('miss');
  };

  const finishTurn = () => {
    if (winner) return;
    saveHistory();
    if (marksInTurn === 0) {
      const next = clonePlayers(players);
      next[activePlayer - 1].totalDarts += 3;
      setPlayers(next);
    }
    const nextTurns = turnsInRound + 1;
    if (nextTurns >= 2) {
      setRound((r) => r + 1);
      setTurnsInRound(0);
    } else {
      setTurnsInRound(nextTurns);
    }
    setActivePlayer((v) => (v === 1 ? 2 : 1));
    setMarksInTurn(0);
    setStarterNotice(null);
  };

  const undo = () => {
    const previous = history.at(-1);
    if (!previous) return;
    setPlayers(previous.players);
    setActivePlayer(previous.activePlayer);
    setMarksInTurn(previous.marksInTurn);
    setRound(previous.round);
    setTurnsInRound(previous.turnsInRound);
    setWinner(previous.winner);
    setHistory((items) => items.slice(0, -1));
  };

  const startNewGame = (
    p1 = setupP1.trim() || 'Spieler 1',
    p2 = setupP2.trim() || 'Spieler 2',
    starterChoice = setupStarter
  ) => {
    const starter: CricketPlayerId =
      starterChoice === 'random' ? (Math.random() < 0.5 ? 1 : 2) : starterChoice;
    setSessionId(`cricket-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setPlayers([createFreshPlayer(p1), createFreshPlayer(p2)]);
    setActivePlayer(starter);
    setMarksInTurn(0);
    setRound(1);
    setTurnsInRound(0);
    setWinner(null);
    setHistory([]);
    setCachedResume(null);
    setGamePhase('playing');
    setStarterNotice(
      starterChoice === 'random'
        ? `🎲 Zufallslos: ${starter === 1 ? p1 : p2} eröffnet!`
        : null
    );
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {}
  };

  const resumeCached = () => {
    if (!cachedResume) return;
    setSessionId(`cricket-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setMode(cachedResume.mode || 'standard');
    if (cachedResume.boardId && isValidBoardId(cachedResume.boardId) && !sessionBoardNum) {
      setBoardId(cachedResume.boardId);
    }
    setPlayers(cachedResume.players);
    setActivePlayer(cachedResume.activePlayer || 1);
    setMarksInTurn(cachedResume.marksInTurn ?? cachedResume.dartsUsedInTurn ?? 0);
    setRound(cachedResume.round || 1);
    setTurnsInRound(cachedResume.turnsInRound || 0);
    setWinner(null);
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

  return (
    <div className="cricket-scope">
      <main className="app">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 pt-3 sm:pt-4">
          <SpecialGameHeader
            title="Darts Cricket"
            activeBoard={boardId}
            onSelectBoard={
              !sessionBoardNum || currentUser?.role === 'admin' ? handleSelectBoard : undefined
            }
            currentUser={currentUser}
            backHref={`/special?board=${boardId}`}
            statusChips={[gamePhase === 'playing' ? `Runde ${round}` : 'Bereit']}
          />
        </div>

        {gamePhase === 'setup' ? (
          <section className="max-w-2xl mx-auto px-4 py-6 sm:py-10 space-y-5">
            {/* Wiederherstellungs-Dialog (Crash- & Wisch-Schutz) */}
            {cachedResume && (
              <div className="rounded-2xl p-4 sm:p-5 bg-amber-500/15 border border-amber-400/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                    ⚠️ Unterbrochenes Cricket-Spiel gefunden!
                  </div>
                  <div className="text-xs sm:text-sm text-slate-200 mt-1">
                    {cachedResume.players[0].name} ({cachedResume.players[0].score}) vs.{' '}
                    {cachedResume.players[1].name} ({cachedResume.players[1].score}) · Runde{' '}
                    {cachedResume.round}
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
                    ✕ Spiel verwerfen
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-[#111515] border border-[#2c3331] p-6 sm:p-8 space-y-6 shadow-2xl">
              <div className="border-b border-[#252c2b] pb-4">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#f4bd45]">
                  DARTS FUN ARENA · TABLET-COCKPIT
                </span>
                <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wide text-[#f2efe5] mt-1">
                  Cricket Match einrichten
                </h1>
                <p className="text-xs sm:text-sm text-[#89908d] mt-1">
                  Spieler, Spielmodus &amp; Startrecht festlegen – der gekoppelte Monitor (
                  {boardDisplayName}) aktualisiert sich automatisch.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#f4bd45] block">
                    Spieler 1
                  </label>
                  <input
                    type="text"
                    value={setupP1}
                    onChange={(e) => setSetupP1(e.target.value)}
                    list="cricket-players-list"
                    className="w-full min-h-[54px] px-4 rounded-xl bg-[#090c0c] border border-[#2f3735] text-white text-base font-bold focus:outline-none focus:border-[#f4bd45]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#62c6b8] block">
                    Spieler 2
                  </label>
                  <input
                    type="text"
                    value={setupP2}
                    onChange={(e) => setSetupP2(e.target.value)}
                    list="cricket-players-list"
                    className="w-full min-h-[54px] px-4 rounded-xl bg-[#090c0c] border border-[#2f3735] text-white text-base font-bold focus:outline-none focus:border-[#62c6b8]"
                  />
                </div>
                <datalist id="cricket-players-list">
                  {validPlayers.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                  Spielmodus
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'standard' as const, label: 'Standard Cricket', sub: 'Punkte sammeln' },
                    { id: 'cut_throat' as const, label: 'Cut-Throat', sub: 'Strafpunkte an Gegner' },
                    { id: 'no_score' as const, label: 'No Score', sub: 'Nur schließen' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMode(opt.id)}
                      className={`min-h-[56px] px-3 py-2.5 rounded-xl border text-left transition-all ${
                        mode === opt.id
                          ? 'bg-[#f4bd45] text-[#0b0e0e] border-[#f4bd45]'
                          : 'bg-[#090c0c] text-slate-200 border-[#2f3735] hover:border-[#4a5451]'
                      }`}
                    >
                      <div className="text-sm font-black leading-tight">{opt.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          mode === opt.id ? 'text-[#4f3d12] font-bold' : 'text-slate-400'
                        }`}
                      >
                        {opt.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Dices className="w-4 h-4 text-[#f4bd45]" />
                  <span>Wer beginnt?</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'random' as const, label: '🎲 Zufall (50/50)' },
                    { id: 1 as const, label: setupP1.trim() || 'Spieler 1' },
                    { id: 2 as const, label: setupP2.trim() || 'Spieler 2' },
                  ].map((opt) => (
                    <button
                      key={String(opt.id)}
                      type="button"
                      onClick={() => setSetupStarter(opt.id)}
                      className={`min-h-[52px] px-3 rounded-xl border text-xs sm:text-sm font-black transition-all truncate ${
                        setupStarter === opt.id
                          ? 'bg-[#f4bd45] text-[#0b0e0e] border-[#f4bd45]'
                          : 'bg-[#090c0c] text-slate-300 border-[#2f3735] hover:border-[#4a5451]'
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
                className="w-full min-h-[60px] rounded-xl bg-[#f4bd45] hover:brightness-105 text-[#0b0e0e] font-black text-base uppercase tracking-wider shadow-lg shadow-[#f4bd45]/20"
              >
                🏏 Cricket-Match starten
              </button>
            </div>
          </section>
        ) : (
          <section className="controller-shell">
            <header className="controller-header">
              <div className="eyebrow-row">
                <p>
                  {boardDisplayName} <span /> Runde {round}
                  {starterNotice && (
                    <>
                      <span />
                      <strong className="text-amber-300">{starterNotice}</strong>
                    </>
                  )}
                </p>
                <div className="eyebrow-controls">
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as CricketMode)}
                    aria-label="Spielmodus"
                  >
                    <option value="standard">Standard Cricket</option>
                    <option value="cut_throat">Cut-Throat</option>
                    <option value="no_score">No Score</option>
                  </select>
                </div>
              </div>

              <div className="player-cards">
                {players.map((player, index) => {
                  const id = (index + 1) as CricketPlayerId;
                  return (
                    <button
                      type="button"
                      className={`player-card player-${id} ${activePlayer === id ? 'active' : ''}`}
                      key={id}
                      onClick={() => {
                        if (!winner) setActivePlayer(id);
                      }}
                    >
                      <span className="player-number">P{id}</span>
                      <span className="player-name">{player.name}</span>
                      <strong>
                        {mode === 'no_score' ? 7 - remainingOpen(player) : player.score}
                      </strong>
                      <small>
                        {remainingOpen(player)} Segmente offen · MPR {calcMpr(player)}
                      </small>
                      {activePlayer === id && !winner && <span className="throwing">Am Wurf</span>}
                      {winner === id && <span className="throwing">🏆 SIEGER</span>}
                    </button>
                  );
                })}
              </div>

              <div className="turn-strip">
                <div>
                  <span>Aufnahme</span>
                  <strong>{active.name}</strong>
                </div>

                <div className={`turn-marks-pill ${marksInTurn > 0 ? 'has-marks' : ''}`}>
                  <strong>{marksInTurn}</strong>
                  <span>{marksInTurn === 1 ? 'Mark in Aufnahme' : 'Marks in Aufnahme'}</span>
                </div>
              </div>
            </header>

            {/* Sieger-Banner im Controller */}
            {winner && (
              <div className="mx-6 my-4 p-5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-teal-500/20 border-2 border-amber-400/70 text-center space-y-3">
                <div className="flex items-center justify-center gap-2 text-amber-300 font-black text-xl uppercase tracking-wide">
                  <Trophy className="w-6 h-6" />
                  <span>{players[winner - 1].name} gewinnt ({modeLabel})!</span>
                </div>
                <div className="text-xs text-slate-300 font-mono">
                  Endstand: {players[0].name} {players[0].score} (MPR {calcMpr(players[0])}) —{' '}
                  {players[1].name} {players[1].score} (MPR {calcMpr(players[1])}) · Runde {round}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={undo}
                    className="min-h-[46px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 border border-white/10"
                  >
                    <RotateCcw className="w-4 h-4" /> Letzten Dart korrigieren
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewGame(players[0].name, players[1].name, 'random')}
                    className="min-h-[46px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black uppercase tracking-wider"
                  >
                    🔄 Revanche starten
                  </button>
                </div>
                <EventRankingButton
                  sessionId={sessionId}
                  gameType="cricket"
                  gameTitle={`Darts Cricket (${modeLabel})`}
                  boardId={boardId}
                  participants={[players[0].name, players[1].name]}
                  winners={[players[winner - 1].name]}
                  isTeamGame={false}
                  summary={`${players[0].score} : ${players[1].score} Pkt · Runde ${round}`}
                />
              </div>
            )}

            <div className="score-list">
              <div className="score-list-head">
                <span>{players[0].name.split(' ')[0]}</span>
                <span>Segment</span>
                <span>{players[1].name.split(' ')[0]}</span>
              </div>

              {SEGMENTS.map((segment) => {
                const closed = players.every((p) => p.hits[segment] >= 3);
                const selectable = !closed && !winner && marksInTurn < 9;

                return (
                  <div className={`score-row ${closed ? 'closed' : ''}`} key={segment}>
                    <div
                      className="mark-display"
                      aria-label={`${players[0].hits[segment]} Treffer für ${players[0].name}`}
                    >
                      <Mark hits={players[0].hits[segment]} closed={closed} />
                    </div>

                    <button
                      type="button"
                      className="segment-label"
                      disabled={!selectable}
                      onClick={() => addHit(segment)}
                      aria-label={`+1 Mark auf ${
                        segment === 'bull' ? 'Bull' : segment
                      } für ${active.name} erfassen`}
                    >
                      <strong>{segment === 'bull' ? 'BULL' : segment}</strong>
                      <small>
                        {closed ? 'geschlossen' : `${SEGMENT_VALUE[segment]} Pkt`}
                      </small>
                    </button>

                    <div
                      className="mark-display"
                      aria-label={`${players[1].hits[segment]} Treffer für ${players[1].name}`}
                    >
                      <Mark hits={players[1].hits[segment]} closed={closed} />
                    </div>

                    {closed && <span className="closed-bar">Closed</span>}
                  </div>
                );
              })}
            </div>

            <footer className="quick-actions">
              <button
                type="button"
                onClick={handleMiss}
                disabled={Boolean(winner) || marksInTurn > 0}
              >
                <Icon name="close" />
                <span>
                  <strong>Miss</strong>
                  <small>0 Treffer · Weiter</small>
                </span>
              </button>
              <button type="button" onClick={undo} disabled={!history.length}>
                <Icon name="undo" />
                <span>
                  <strong>Undo</strong>
                  <small>Letzte Eingabe</small>
                </span>
              </button>
              <button
                type="button"
                className="primary-action"
                onClick={finishTurn}
                disabled={Boolean(winner)}
              >
                <span>
                  <strong>Aufnahme beenden</strong>
                  <small>
                    {marksInTurn > 0
                      ? `${marksInTurn} ${marksInTurn === 1 ? 'Mark' : 'Marks'} · Weiter`
                      : 'Nächster Spieler'}
                  </small>
                </span>
                <Icon name="skip" />
              </button>
            </footer>
          </section>
        )}
      </main>
    </div>
  );
}
