'use client';

import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import {
  GolfBotDifficulty,
  GolfHoleDefinition,
  GolfHolesCount,
  GolfLastActionBanner,
  GolfPlayerState,
} from '@/app/special/dartsgolf/types';
import type { GolfPlayer } from '@/components/DartGolfArenaContainer';
import { getBoardDisplayName } from '@/lib/playerSlugs';
import './dart-golf-monitor.css';

export interface HolographicDartsGolfProps {
  boardId: string;
  p1Name: string;
  p2Name: string;
  activePlayer: 1 | 2;
  holesCount: GolfHolesCount;
  currentHoleIndex: number;
  coursePar: number;
  holes: GolfHoleDefinition[];
  isComputer: boolean;
  computerLevel?: GolfBotDifficulty;
  p1: GolfPlayerState;
  p2: GolfPlayerState;
  players?: [GolfPlayer, GolfPlayer];
  isEqualizingTurn?: boolean;
  isGameFinished?: boolean;
  lastAction?: GolfLastActionBanner | null;
  winnerPlayer?: 1 | 2 | 'draw' | null;
  winnerName?: string | null;
  currentTime?: string;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

function formatPenalty(points: number): string {
  if (points <= 0) return '0';
  return `−${points}`;
}

function buildFallbackPlayer(
  id: string,
  name: string,
  st: GolfPlayerState,
  isBot: boolean
): GolfPlayer {
  const scores: Record<number, number> = {};
  const holedByHole: Record<number, boolean> = {};
  for (const h of st.completedHoles || []) {
    scores[h.holeNumber] = h.strokes;
    holedByHole[h.holeNumber] = Boolean(h.holedOut);
  }
  return {
    id,
    playerName: name,
    initials: name.slice(0, 2).toUpperCase() || 'SP',
    isBot,
    penaltyPoints: Math.max(0, -(st.scoreToPar ?? 0)),
    totalStrokes: st.totalStrokes ?? 0,
    currentHole: 1,
    currentHoleStrokes: st.currentHoleStrokes ?? 0,
    remainingDistance: st.currentDistance ?? 0,
    holeFinished: Boolean(st.currentHoleHoledOut || st.currentHolePickedUp),
    scores,
    holedByHole,
  };
}

function FlagIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 21V3m0 1h10l-2.5 3L16 10H6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3 21h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <FlagIcon className="w-5 h-5" />
      </span>
      <div>
        <strong>DART GOLF</strong>
        <span>DARTS FUN ARENA</span>
      </div>
    </div>
  );
}

export default function HolographicDartsGolfCockpit({
  boardId,
  p1Name,
  p2Name,
  activePlayer,
  holesCount,
  currentHoleIndex,
  holes,
  isComputer,
  p1,
  p2,
  players,
  isEqualizingTurn = false,
  isGameFinished = false,
  winnerPlayer = null,
  winnerName = null,
  isFullscreen = false,
  onToggleFullscreen,
}: HolographicDartsGolfProps) {
  const safeHoles = holes && holes.length > 0 ? holes : [];
  const safeHoleIdx = Math.min(Math.max(0, currentHoleIndex), Math.max(0, safeHoles.length - 1));
  const currentHole: GolfHoleDefinition = safeHoles[safeHoleIdx] || {
    holeNumber: safeHoleIdx + 1,
    par: 4,
    startDistance: 150,
    name: 'Fairway',
    hazardHint: 'Spiele den Ball exakt auf 0 Meter',
  };

  const matchPlayers: [GolfPlayer, GolfPlayer] =
    Array.isArray(players) && players.length === 2
      ? players
      : [
          buildFallbackPlayer('p1', p1Name || 'Spieler 1', p1, false),
          buildFallbackPlayer('p2', p2Name || (isComputer ? 'Computer' : 'Spieler 2'), p2, isComputer),
        ];

  const activePlayerIndex = activePlayer === 2 ? 1 : 0;
  const finished = Boolean(isGameFinished || winnerPlayer);
  const totalHolesCount = safeHoles.length || holesCount;

  const visibleNineStart = safeHoleIdx < 9 ? 0 : 9;
  const visibleHoles = safeHoles.slice(visibleNineStart, visibleNineStart + 9);
  const nineTitle = visibleNineStart === 0 ? 'Front Nine (1–9)' : 'Back Nine (10–18)';

  const resolvedWinnerHeadline =
    winnerPlayer === 'draw'
      ? '🤝 Unentschieden!'
      : winnerPlayer
      ? `🏆 ${(
          winnerName ||
          (winnerPlayer === 1 ? matchPlayers[0].playerName : matchPlayers[1].playerName)
        ).trim()} gewinnt!`
      : '';

  return (
    <div className="dart-golf-scope fixed inset-0 z-50 w-full h-full overflow-hidden select-none">
      <main className="monitor-shell h-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="monitor-course"
          src="/dart-golf-course.png"
          alt="Golfplatz mit Fairway und Grün"
        />
        <div className="monitor-shade" />

        <header className="monitor-header">
          <Brand />
          <div className="monitor-hole">
            LOCH {currentHole.holeNumber}/{totalHolesCount}{' '}
            <span>
              PAR {currentHole.par} · {currentHole.startDistance} M
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="live-badge">
              <span /> {getBoardDisplayName(boardId).toUpperCase()} · LIVE
            </div>
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-300 hover:text-white transition-all"
                aria-label="Vollbild umschalten"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </header>

        {/* Spieler 1 links, Gegner rechts direkt über dem Club Scorecard Board */}
        <div className="monitor-bottom-dock">
          <section
            className="monitor-players-hud"
            aria-label="Entfernung beider Spieler zum Loch"
          >
            {matchPlayers.map((pl, idx) => {
              const progressPct = Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    ((currentHole.startDistance - pl.remainingDistance) /
                      Math.max(1, currentHole.startDistance)) *
                      100
                  )
                )
              );
              const isAct = idx === activePlayerIndex && !finished;
              const holedNow = pl.holeFinished && pl.remainingDistance === 0;

              return (
                <article
                  key={pl.id}
                  className={`monitor-player-card ${isAct ? 'active' : ''} ${
                    holedNow ? 'holed' : ''
                  }`}
                >
                  <div className="monitor-player-top">
                    <div className="monitor-player-ident">
                      <b>0{idx + 1}</b>
                      <strong>{pl.playerName.toUpperCase()}</strong>
                    </div>
                    <span className="monitor-player-badge">
                      {holedNow
                        ? '⛳ EINGELOCHT'
                        : isAct
                        ? isEqualizingTurn
                          ? '⚡ NACHZIEHEN'
                          : 'AM ZUG'
                        : 'WARTET'}
                    </span>
                  </div>

                  <div className="monitor-player-distance">
                    <div className="monitor-player-meters">
                      <strong>{holedNow ? '0 m' : pl.remainingDistance}</strong>
                      {!holedNow && <span>METER ZUM LOCH</span>}
                    </div>
                    <div className="monitor-player-meta">
                      <b>MINUSPKT: {formatPenalty(pl.penaltyPoints)}</b>
                      <span>Schlag {pl.currentHoleStrokes}</span>
                    </div>
                  </div>

                  <div className="monitor-progress-track">
                    <div
                      className="monitor-progress-fill"
                      style={{ width: `${holedNow ? 100 : progressPct}%` }}
                    />
                  </div>
                </article>
              );
            })}
          </section>

          {/* Club-Scoreboard unten inklusive REST-Spalte & Minuspunkte */}
          <section className="scoreboard">
            <div className="scoreboard-title">
              <div>
                <span>CLUB SCORECARD</span>
                <strong>{nineTitle}</strong>
              </div>
              <div className="legend">
                <i className="birdie" /> EINGELOCHT (0){' '}
                <i className="bogey" /> MINUSPUNKTE (−1 PRO METER REST)
              </div>
            </div>

            <div className="score-table">
              <div className="score-row score-row--head">
                <span>SPIELER</span>
                <span>REST</span>
                {visibleHoles.map(({ holeNumber }) => (
                  <span
                    className={holeNumber === currentHole.holeNumber ? 'current-hole' : ''}
                    key={holeNumber}
                  >
                    {holeNumber}
                  </span>
                ))}
                <span>GES.</span>
              </div>

              {matchPlayers.map((pl, idx) => (
                <div
                  key={pl.id}
                  className={`score-row ${
                    activePlayerIndex === idx && !finished ? 'score-row--active' : ''
                  }`}
                >
                  <span>
                    <b>0{idx + 1}</b>
                    <strong>{pl.playerName.toUpperCase()}</strong>
                    <small>
                      {pl.holeFinished && pl.remainingDistance === 0
                        ? 'IM LOCH'
                        : activePlayerIndex === idx && !finished
                        ? isEqualizingTurn
                          ? 'NACHZIEHEN'
                          : 'AM ZUG'
                        : 'WARTET'}
                    </small>
                  </span>
                  <span className="rest-col">
                    {pl.holeFinished && pl.remainingDistance === 0
                      ? '⛳ 0m'
                      : `${pl.remainingDistance} m`}
                  </span>
                  {visibleHoles.map(({ holeNumber }) => {
                    const val = pl.scores?.[holeNumber];
                    const holed = pl.holedByHole?.[holeNumber];
                    return (
                      <span
                        key={holeNumber}
                        className={
                          val === undefined ? '' : holed ? 'under' : val > 0 ? 'over' : ''
                        }
                      >
                        {val === undefined ? '•' : holed ? '⛳ 0' : val > 0 ? `−${val}` : '0'}
                      </span>
                    );
                  })}
                  <span className={pl.penaltyPoints > 0 ? 'total-penalty' : 'total-under'}>
                    {formatPenalty(pl.penaltyPoints)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Sieger-Overlay für den externen Monitor (ohne Touch-Buttons) */}
        {winnerPlayer && (
          <div className="golf-overlay" role="dialog" aria-modal="true">
            <div className="golf-modal">
              <span className="setup-section-label" style={{ marginTop: 0 }}>
                ⛳ {totalHolesCount} Löcher beendet
              </span>
              <h2>{resolvedWinnerHeadline}</h2>
              <p style={{ marginBottom: 0 }}>
                {matchPlayers[0].playerName}: {formatPenalty(matchPlayers[0].penaltyPoints)}{' '}
                Minuspunkte ({matchPlayers[0].totalStrokes} Schläge) ·{' '}
                {matchPlayers[1].playerName}: {formatPenalty(matchPlayers[1].penaltyPoints)}{' '}
                Minuspunkte ({matchPlayers[1].totalStrokes} Schläge)
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
