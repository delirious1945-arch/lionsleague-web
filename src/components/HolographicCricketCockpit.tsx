'use client';

import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { getBoardDisplayName } from '@/lib/playerSlugs';
import '@/app/special/cricket/cricket.css';

export type CricketSegment = '20' | '19' | '18' | '17' | '16' | '15' | 'bull';
export type CricketPlayerId = 1 | 2;
export type CricketMode = 'standard' | 'cut_throat' | 'no_score';

export interface CricketPlayerState {
  name: string;
  score: number;
  hits: Record<CricketSegment, number>;
  totalMarks: number;
  totalDarts: number;
}

export interface CricketLiveData {
  mode?: CricketMode;
  modeLabel?: string;
  boardId?: string;
  round?: number;
  activePlayer?: CricketPlayerId;
  marksInTurn?: number;
  dartsUsedInTurn?: number;
  winner?: CricketPlayerId | null;
  players?: [CricketPlayerState, CricketPlayerState] | CricketPlayerState[];
}

interface HolographicCricketCockpitProps {
  boardId: string;
  data: CricketLiveData;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const SEGMENTS: CricketSegment[] = ['20', '19', '18', '17', '16', '15', 'bull'];

const DEFAULT_HITS: Record<CricketSegment, number> = {
  '20': 0,
  '19': 0,
  '18': 0,
  '17': 0,
  '16': 0,
  '15': 0,
  bull: 0,
};

function normalizePlayer(
  raw: Partial<CricketPlayerState> | undefined,
  fallbackName: string
): CricketPlayerState {
  return {
    name: raw?.name || fallbackName,
    score: Number(raw?.score || 0),
    hits: { ...DEFAULT_HITS, ...(raw?.hits || {}) },
    totalMarks: Number(raw?.totalMarks || 0),
    totalDarts: Number(raw?.totalDarts || 0),
  };
}

function remainingOpen(player: CricketPlayerState): number {
  return SEGMENTS.filter((seg) => (player.hits[seg] || 0) < 3).length;
}

function calcMpr(player: CricketPlayerState): string {
  if (!player.totalDarts) return '0.00';
  return ((player.totalMarks / player.totalDarts) * 3).toFixed(2);
}

function SignalIcon({ size = 17 }: { size?: number }) {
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
      <path d="M5 16.5a10 10 0 0 1 14 0M8.5 20a5 5 0 0 1 7 0M2 13a14 14 0 0 1 20 0" />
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
  const visibleHits = Math.min(Math.max(0, hits), 3);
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

export default function HolographicCricketCockpit({
  boardId,
  data,
  isFullscreen = false,
  onToggleFullscreen,
}: HolographicCricketCockpitProps) {
  const mode: CricketMode = data.mode || 'standard';
  const modeLabel =
    data.modeLabel ||
    (mode === 'cut_throat'
      ? 'Cut-Throat'
      : mode === 'no_score'
      ? 'No Score'
      : 'Standard Cricket');

  const p1 = normalizePlayer(data.players?.[0], 'Spieler 1');
  const p2 = normalizePlayer(data.players?.[1], 'Spieler 2');
  const players: [CricketPlayerState, CricketPlayerState] = [p1, p2];

  const activePlayer: CricketPlayerId = data.activePlayer === 2 ? 2 : 1;
  const winner: CricketPlayerId | null =
    data.winner === 1 || data.winner === 2 ? data.winner : null;
  const round = Number(data.round || 1);
  const marksInTurn = Number(data.marksInTurn ?? data.dartsUsedInTurn ?? 0);
  const active = players[activePlayer - 1];
  const boardDisplayName = getBoardDisplayName(boardId || data.boardId || '1');

  return (
    <div className="cricket-scope cricket-monitor-fullscreen fixed inset-0 z-50 w-screen h-screen overflow-hidden select-none">
      <main className="app board-app">
        <section className="spectator-shell">
          <header className="board-header">
            <div>
              <span className="board-kicker">DARTS FUN ARENA</span>
              <h1>
                Cricket <i>Night</i>
              </h1>
            </div>
            <div className="mode-pill">{modeLabel}</div>
            <div className="board-meta flex items-center justify-end gap-3">
              <div>
                <span>{boardDisplayName}</span>
                <strong>Runde {round}</strong>
              </div>
              {onToggleFullscreen && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  title={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                  aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                  className="p-2 rounded-lg border border-[#323836] bg-[#151918] text-[#aeb5b2] hover:text-[#f5f3ec] hover:border-[#535c59] transition-colors"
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
              const closed = players.every((p) => (p.hits[segment] || 0) >= 3);
              return (
                <div className={`board-row ${closed ? 'closed' : ''}`} key={segment}>
                  <Mark hits={players[0].hits[segment] || 0} closed={closed} large />
                  <strong>{segment === 'bull' ? 'BULL' : segment}</strong>
                  <Mark hits={players[1].hits[segment] || 0} closed={closed} large />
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
              <SignalIcon size={17} />
              <span>Live vom Oche</span>
            </div>
            <p>
              <span className="accent-dot" />{' '}
              {winner
                ? `🏆 ${players[winner - 1].name} gewinnt das Match!`
                : `${active.name} am Wurf`}
              <b>·</b> {marksInTurn} {marksInTurn === 1 ? 'Mark' : 'Marks'} in Aufnahme
            </p>
            <div className="sponsor">
              DARTS <small>FUN ARENA</small>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
