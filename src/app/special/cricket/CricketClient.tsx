'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Dices, RotateCcw, Settings2, Trophy, X } from 'lucide-react';
import type { Player } from '@/lib/data';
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
  dartsUsedInTurn: number;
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
  name: 'screen' | 'tablet' | 'undo' | 'skip' | 'close' | 'signal';
  size?: number;
}) {
  const paths = {
    screen: (
      <>
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </>
    ),
    tablet: (
      <>
        <rect x="5" y="2" width="14" height="20" rx="2.5" />
        <path d="M10 18h4" />
      </>
    ),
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
    signal: (
      <path d="M5 16.5a10 10 0 0 1 14 0M8.5 20a5 5 0 0 1 7 0M2 13a14 14 0 0 1 20 0" />
    ),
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

  const [view, setView] = useState<'controller' | 'board'>('controller');
  const [mode, setMode] = useState<CricketMode>('standard');
  const [boardId, setBoardId] = useState<string>('01');
  const [players, setPlayers] = useState<[CricketPlayerState, CricketPlayerState]>(() => [
    createFreshPlayer(defaultP1),
    createFreshPlayer(defaultP2),
  ]);
  const [activePlayer, setActivePlayer] = useState<CricketPlayerId>(1);
  const [dartsUsedInTurn, setDartsUsedInTurn] = useState<number>(0);
  const [multiplier, setMultiplier] = useState<1 | 2 | 3>(1);
  const [round, setRound] = useState<number>(1);
  const [turnsInRound, setTurnsInRound] = useState<number>(0);
  const [winner, setWinner] = useState<CricketPlayerId | null>(null);
  const [history, setHistory] = useState<CricketSnapshot[]>([]);

  // Setup-Modal State
  const [showSetup, setShowSetup] = useState<boolean>(false);
  const [setupP1, setSetupP1] = useState<string>(defaultP1);
  const [setupP2, setSetupP2] = useState<string>(defaultP2);
  const [setupStarter, setSetupStarter] = useState<'random' | 1 | 2>('random');
  const [starterNotice, setStarterNotice] = useState<string | null>(null);

  // Crash- & Wisch-Schutz (localStorage Auto-Resume)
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
  }, []);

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
            dartsUsedInTurn,
            round,
            turnsInRound,
            winner,
            updatedAt: Date.now(),
          })
        );
      } catch {}
    }
  }, [mode, boardId, players, activePlayer, dartsUsedInTurn, round, turnsInRound, winner]);

  const modeLabel =
    mode === 'standard'
      ? 'Standard Cricket'
      : mode === 'cut_throat'
      ? 'Cut-Throat'
      : 'No Score';

  const active = players[activePlayer - 1];

  const saveHistory = () => {
    setHistory((items) => [
      ...items.slice(-49),
      {
        players: clonePlayers(players),
        activePlayer,
        dartsUsedInTurn,
        round,
        turnsInRound,
        winner,
      },
    ]);
  };

  const addHit = (segment: CricketSegment) => {
    if (winner || dartsUsedInTurn >= 3) return;
    const isClosed = players.every((p) => p.hits[segment] >= 3);
    if (isClosed) return;

    saveHistory();
    const effectiveMult = segment === 'bull' ? Math.min(multiplier, 2) : multiplier;
    const playerIndex = activePlayer - 1;
    const opponentIndex = activePlayer === 1 ? 1 : 0;

    const next = clonePlayers(players);
    const prevHits = next[playerIndex].hits[segment];
    const totalAfter = prevHits + effectiveMult;
    const scoringMarks = Math.max(0, totalAfter - 3);

    next[playerIndex].hits[segment] = Math.min(3, totalAfter);
    next[playerIndex].totalDarts += 1;
    next[playerIndex].totalMarks += effectiveMult;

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
    setDartsUsedInTurn((v) => v + 1);
    setMultiplier(1);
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
    if (winner || dartsUsedInTurn >= 3) return;
    saveHistory();
    const next = clonePlayers(players);
    next[activePlayer - 1].totalDarts += 1;
    setPlayers(next);
    setDartsUsedInTurn((v) => v + 1);
    setMultiplier(1);
    setStarterNotice(null);
    playCricketTone('miss');
  };

  const finishTurn = () => {
    if (winner) return;
    saveHistory();
    const nextTurns = turnsInRound + 1;
    if (nextTurns >= 2) {
      setRound((r) => r + 1);
      setTurnsInRound(0);
    } else {
      setTurnsInRound(nextTurns);
    }
    setActivePlayer((v) => (v === 1 ? 2 : 1));
    setDartsUsedInTurn(0);
    setMultiplier(1);
    setStarterNotice(null);
  };

  const undo = () => {
    const previous = history.at(-1);
    if (!previous) return;
    setPlayers(previous.players);
    setActivePlayer(previous.activePlayer);
    setDartsUsedInTurn(previous.dartsUsedInTurn);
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
    setPlayers([createFreshPlayer(p1), createFreshPlayer(p2)]);
    setActivePlayer(starter);
    setDartsUsedInTurn(0);
    setMultiplier(1);
    setRound(1);
    setTurnsInRound(0);
    setWinner(null);
    setHistory([]);
    setCachedResume(null);
    setShowSetup(false);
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
    setMode(cachedResume.mode || 'standard');
    setBoardId(cachedResume.boardId || '01');
    setPlayers(cachedResume.players);
    setActivePlayer(cachedResume.activePlayer || 1);
    setDartsUsedInTurn(cachedResume.dartsUsedInTurn || 0);
    setRound(cachedResume.round || 1);
    setTurnsInRound(cachedResume.turnsInRound || 0);
    setWinner(null);
    setHistory([]);
    setCachedResume(null);
  };

  const discardCached = () => {
    setCachedResume(null);
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {}
  };

  return (
    <div className="cricket-scope">
      <main className={view === 'board' ? 'app board-app' : 'app'}>
        <nav className="view-switcher" aria-label="Ansicht wählen">
          <div className="brand-group">
            <Link href="/special" className="arena-back-link">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Arena</span>
            </Link>
            <div className="brand">
              <span className="brand-target">
                <span />
              </span>
              <div>
                <strong>OCHE</strong>
                <small>Cricket Matchroom</small>
              </div>
            </div>
          </div>

          <div className="view-tabs">
            <button
              type="button"
              className={view === 'controller' ? 'active' : ''}
              onClick={() => setView('controller')}
            >
              <Icon name="tablet" size={17} /> Steuerung
            </button>
            <button
              type="button"
              className={view === 'board' ? 'active' : ''}
              onClick={() => setView('board')}
            >
              <Icon name="screen" size={18} /> Zuschauer
            </button>
          </div>

          <div className="nav-right">
            <button
              type="button"
              className="setup-trigger"
              onClick={() => {
                setSetupP1(players[0].name);
                setSetupP2(players[1].name);
                setShowSetup(true);
              }}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Setup / Neu</span>
            </button>
            <div className="live-status">
              <span /> Live verbunden
            </div>
          </div>
        </nav>

        {/* Wiederherstellungs-Dialog (Crash- & Wisch-Schutz) */}
        {cachedResume && view === 'controller' && (
          <div className="max-w-[760px] mx-auto px-4 pt-4">
            <div className="rounded-xl p-4 bg-amber-500/15 border border-amber-400/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                  ⚠️ Unterbrochenes Cricket-Spiel gefunden!
                </div>
                <div className="text-xs text-slate-200 mt-0.5">
                  {cachedResume.players[0].name} ({cachedResume.players[0].score}) vs.{' '}
                  {cachedResume.players[1].name} ({cachedResume.players[1].score}) · Runde{' '}
                  {cachedResume.round}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resumeCached}
                  className="min-h-[44px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
                >
                  ▶ Spiel fortsetzen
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

        {view === 'controller' ? (
          <section className="controller-shell">
            <header className="controller-header">
              <div className="eyebrow-row">
                <p>
                  Board {boardId} <span /> Runde {round}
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

                <div className="dart-progress">
                  {[1, 2, 3].map((dartNum) => (
                    <span
                      key={dartNum}
                      className={
                        dartNum <= dartsUsedInTurn
                          ? 'done'
                          : dartNum === dartsUsedInTurn + 1 && !winner
                          ? 'current'
                          : ''
                      }
                    >
                      {dartNum}
                    </span>
                  ))}
                </div>

                <div className="multiplier-toggle" role="group" aria-label="Multiplikator wählen">
                  {([1, 2, 3] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={multiplier === m ? 'active' : ''}
                      onClick={() => setMultiplier(m)}
                      title={m === 1 ? 'Single (1×)' : m === 2 ? 'Doppel (2×)' : 'Triple (3×)'}
                    >
                      {m === 1 ? '1×' : m === 2 ? '2×' : '3×'}
                    </button>
                  ))}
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
              </div>
            )}

            <div className="score-list">
              <div className="score-list-head">
                <span>{players[0].name.split(' ')[0]}</span>
                <span>Segment ({multiplier === 1 ? 'Single' : multiplier === 2 ? 'Doppel' : 'Triple'})</span>
                <span>{players[1].name.split(' ')[0]}</span>
              </div>

              {SEGMENTS.map((segment) => {
                const closed = players.every((p) => p.hits[segment] >= 3);
                const selectable = !closed && !winner && dartsUsedInTurn < 3;
                const effectiveMult = segment === 'bull' ? Math.min(multiplier, 2) : multiplier;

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
                      aria-label={`${effectiveMult}× Treffer auf ${
                        segment === 'bull' ? 'Bull' : segment
                      } für ${active.name} erfassen`}
                    >
                      <strong>{segment === 'bull' ? 'BULL' : segment}</strong>
                      <small>
                        {closed
                          ? 'geschlossen'
                          : `${SEGMENT_VALUE[segment]} Pkt${
                              effectiveMult > 1 ? ` · +${effectiveMult} Marks` : ''
                            }`}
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
                disabled={Boolean(winner) || dartsUsedInTurn >= 3}
              >
                <Icon name="close" />
                <span>
                  <strong>Miss</strong>
                  <small>0 Treffer</small>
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
                    {dartsUsedInTurn >= 3 ? '3/3 geworfen · Weiter' : 'Nächster Spieler'}
                  </small>
                </span>
                <Icon name="skip" />
              </button>
            </footer>
          </section>
        ) : (
          <section className="spectator-shell">
            <header className="board-header">
              <div>
                <span className="board-kicker">DARTS FUN ARENA</span>
                <h1>
                  Cricket <i>Night</i>
                </h1>
              </div>
              <div className="mode-pill">{modeLabel}</div>
              <div className="board-meta">
                <span>Board {boardId}</span>
                <strong>Runde {round}</strong>
              </div>
            </header>

            <div className="board-score">
              <div
                className={`board-player board-player-one ${
                  activePlayer === 1 || winner === 1 ? 'active' : ''
                }`}
              >
                <div className="board-player-info">
                  {winner === 1 && <span className="board-winner-tag">🏆 SIEGER</span>}
                  <h2>{players[0].name}</h2>
                  <small>
                    {mode === 'no_score' ? 'Segmente' : 'Punkte'} · MPR {calcMpr(players[0])}
                  </small>
                </div>
                <strong className="big-score">
                  {mode === 'no_score' ? 7 - remainingOpen(players[0]) : players[0].score}
                </strong>
              </div>

              <div
                className={`board-player board-player-two ${
                  activePlayer === 2 || winner === 2 ? 'active' : ''
                }`}
              >
                <div className="board-player-info">
                  {winner === 2 && <span className="board-winner-tag">🏆 SIEGER</span>}
                  <h2>{players[1].name}</h2>
                  <small>
                    {mode === 'no_score' ? 'Segmente' : 'Punkte'} · MPR {calcMpr(players[1])}
                  </small>
                </div>
                <strong className="big-score">
                  {mode === 'no_score' ? 7 - remainingOpen(players[1]) : players[1].score}
                </strong>
              </div>
            </div>

            <div className="board-table">
              <div className="board-table-head">
                <span>Marks</span>
                <span>Ziel</span>
                <span>Marks</span>
              </div>
              {SEGMENTS.map((segment) => {
                const closed = players.every((p) => p.hits[segment] >= 3);
                return (
                  <div className={`board-row ${closed ? 'closed' : ''}`} key={segment}>
                    <Mark hits={players[0].hits[segment]} closed={closed} large />
                    <strong>{segment === 'bull' ? 'BULL' : segment}</strong>
                    <Mark hits={players[1].hits[segment]} closed={closed} large />
                    {closed && (
                      <span className="board-closed">
                        <i /> Closed <i />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <footer className="board-footer">
              <div>
                <Icon name="signal" size={17} />
                <span>Live vom Oche</span>
              </div>
              <p>
                <span className="accent-dot" />{' '}
                {winner
                  ? `🏆 ${players[winner - 1].name} gewinnt das Match!`
                  : `${active.name} am Wurf`}
                <b>·</b> {dartsUsedInTurn}/3 Darts erfasst
              </p>
              <div className="sponsor">
                DARTS <small>FUN ARENA</small>
              </div>
            </footer>
          </section>
        )}

        {/* Setup / Neues Spiel Modal */}
        {showSetup && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-[#111515] border border-[#323a38] p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#252c2b] pb-3">
                <div>
                  <h2 className="text-xl font-black uppercase tracking-wide text-[#f2efe5]">
                    Cricket Match einrichten
                  </h2>
                  <p className="text-xs text-[#89908d]">
                    Spieler, Modus, Monitor &amp; Startrecht wählen
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSetup(false)}
                  className="w-10 h-10 rounded-lg bg-[#1a201f] text-slate-300 hover:text-white flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#f4bd45]">
                    Spieler 1 (Amber)
                  </label>
                  <input
                    type="text"
                    value={setupP1}
                    onChange={(e) => setSetupP1(e.target.value)}
                    list="cricket-players-list"
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#090c0c] border border-[#2f3735] text-white text-sm font-bold focus:outline-none focus:border-[#f4bd45]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#62c6b8]">
                    Spieler 2 (Teal)
                  </label>
                  <input
                    type="text"
                    value={setupP2}
                    onChange={(e) => setSetupP2(e.target.value)}
                    list="cricket-players-list"
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#090c0c] border border-[#2f3735] text-white text-sm font-bold focus:outline-none focus:border-[#62c6b8]"
                  />
                </div>
                <datalist id="cricket-players-list">
                  {validPlayers.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Spielmodus
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as CricketMode)}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-[#090c0c] border border-[#2f3735] text-white text-sm font-bold"
                  >
                    <option value="standard">Standard Cricket</option>
                    <option value="cut_throat">Cut-Throat (Strafpunkte)</option>
                    <option value="no_score">No Score (Nur Schließen)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Monitor / Board
                  </label>
                  <select
                    value={boardId}
                    onChange={(e) => setBoardId(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-xl bg-[#090c0c] border border-[#2f3735] text-white text-sm font-bold"
                  >
                    {['01', '02', '03', '04', '05'].map((b) => (
                      <option key={b} value={b}>
                        Board {b} (TV)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Dices className="w-3.5 h-3.5 text-[#f4bd45]" />
                  <span>Wer beginnt?</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'random' as const, label: '🎲 Zufall (50/50)' },
                    { id: 1 as const, label: 'P1 beginnt' },
                    { id: 2 as const, label: 'P2 beginnt' },
                  ].map((opt) => (
                    <button
                      key={String(opt.id)}
                      type="button"
                      onClick={() => setSetupStarter(opt.id)}
                      className={`min-h-[46px] px-2 rounded-xl border text-xs font-black transition-all ${
                        setupStarter === opt.id
                          ? 'bg-[#f4bd45] text-[#0b0e0e] border-[#f4bd45]'
                          : 'bg-[#090c0c] text-slate-300 border-[#2f3735]'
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
                className="w-full min-h-[54px] rounded-xl bg-[#f4bd45] hover:brightness-105 text-[#0b0e0e] font-black text-sm uppercase tracking-wider"
              >
                🏏 Neues Cricket-Match starten
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
