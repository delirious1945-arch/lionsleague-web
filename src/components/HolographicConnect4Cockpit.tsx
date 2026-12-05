'use client';

import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { getBoardDisplayName } from '@/lib/playerSlugs';
import '@/app/special/connect4/connect4.css';

export type Connect4PlayerId = 1 | 2;
export type Connect4Cell = Connect4PlayerId | null;

export interface Connect4Coord {
  row: number;
  col: number;
}

export interface Connect4LiveData {
  p1Name?: string;
  p2Name?: string;
  board?: Connect4Cell[][];
  activePlayer?: Connect4PlayerId;
  darts?: number;
  turns?: number;
  columnTargets?: Array<string | number>;
  winner?: Connect4PlayerId | 'draw' | null;
  winningLine?: Connect4Coord[];
  justRotated?: boolean;
}

export type Connect4TargetKind = 'single' | 'double' | 'triple' | 'sbull' | 'bull';

export interface ParsedConnect4Target {
  raw: string;
  label: string;
  kicker: string;
  kind: Connect4TargetKind;
}

export function parseConnect4Target(target: string | number): ParsedConnect4Target {
  const raw = String(target).trim().toUpperCase();
  if (raw === 'BULL' || raw === 'DB' || raw === '50') {
    return { raw: 'BULL', label: 'BULL', kicker: '50 · BULL', kind: 'bull' };
  }
  if (raw === 'S-BULL' || raw === 'SBULL' || raw === 'SB' || raw === '25') {
    return { raw: 'S-BULL', label: 'S-BULL', kicker: '25 · SINGLE', kind: 'sbull' };
  }
  if (/^T\d{1,2}$/.test(raw)) {
    return { raw, label: raw, kicker: 'TRIPLE', kind: 'triple' };
  }
  if (/^D\d{1,2}$/.test(raw)) {
    return { raw, label: raw, kicker: 'DOPPEL', kind: 'double' };
  }
  return { raw, label: raw, kicker: 'ZIEL', kind: 'single' };
}

interface HolographicConnect4CockpitProps {
  boardId: string;
  data: Connect4LiveData;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const ROWS = 6;
const COLS = 7;
const TURNS_PER_ROTATION = 3;

function createFallbackBoard(): Connect4Cell[][] {
  return Array.from({ length: ROWS }, () => Array<Connect4Cell>(COLS).fill(null));
}

function splitPlayerNameLines(name: string): [string, string | null] {
  const parts = name.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return ['SPIELER', null];
  if (parts.length === 1) return [parts[0], null];
  const splitIndex = Math.ceil(parts.length / 2);
  return [parts.slice(0, splitIndex).join(' '), parts.slice(splitIndex).join(' ')];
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

export default function HolographicConnect4Cockpit({
  boardId,
  data,
  isFullscreen = false,
  onToggleFullscreen,
}: HolographicConnect4CockpitProps) {
  const p1Name = data.p1Name || 'Spieler 1';
  const p2Name = data.p2Name || 'Spieler 2';
  const board =
    Array.isArray(data.board) && data.board.length === ROWS
      ? data.board
      : createFallbackBoard();
  const columnTargets =
    Array.isArray(data.columnTargets) && data.columnTargets.length === COLS
      ? data.columnTargets.map(String)
      : ['18', 'D16', '12', 'BULL', 'T20', '7', '15'];
  const activePlayer: Connect4PlayerId = data.activePlayer === 2 ? 2 : 1;
  const turns = Number(data.turns || 0);
  const turnsUntilRotation = TURNS_PER_ROTATION - (turns % TURNS_PER_ROTATION);
  const winner = data.winner ?? null;
  const winningLine = Array.isArray(data.winningLine) ? data.winningLine : [];
  const justRotated = Boolean(data.justRotated);

  const winnerName = winner === 1 ? p1Name : winner === 2 ? p2Name : null;
  const hasWinner = winningLine.length > 0;
  const isWinCell = (r: number, c: number) =>
    winningLine.some((coord) => coord.row === r && coord.col === c);

  const [p1Line1, p1Line2] = splitPlayerNameLines(p1Name);
  const [p2Line1, p2Line2] = splitPlayerNameLines(p2Name);

  const boardDisplayName = getBoardDisplayName(boardId).toUpperCase();

  return (
    <div className="connect4-scope connect4-monitor-fullscreen fixed inset-0 z-50 w-screen h-screen overflow-hidden select-none">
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
            {boardDisplayName} <i /> AUFNAHME {turns + 1}
          </div>
          <div className="arena-live flex items-center gap-3">
            <span className="flex items-center gap-2">
              <i /> LIVE
            </span>
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                className="p-2 rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:text-white transition-colors"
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

        <section className="arena-content">
          <div
            className={`arena-player p1 ${
              activePlayer === 1 || winner === 1 ? 'active' : ''
            }`}
          >
            <h2>
              <span>{p1Line1}</span>
              {p1Line2 && <span>{p1Line2}</span>}
            </h2>
            <div className="arena-player-chip">
              <Mark player={1} playerName={p1Name} />
            </div>
            {winner === 1 && <div className="turn-badge">🏆 SIEGER!</div>}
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
                  <span>↻</span> NEUE ZIELE IN <strong>{turnsUntilRotation}</strong>{' '}
                  {turnsUntilRotation === 1 ? 'AUFNAHME' : 'AUFNAHMEN'}
                </>
              )}
            </div>

            <div className="game-grid">
              {columnTargets.map((target, column) => {
                const isFull = board[0]?.[column] !== null;
                const parsed = parseConnect4Target(target);
                return (
                  <div
                    className={`column-head target-${parsed.kind} ${isFull ? 'col-full' : ''} ${
                      justRotated ? 'just-rotated' : ''
                    } flex flex-col items-center justify-center`}
                    key={`target-${column}-${parsed.raw}`}
                  >
                    <span className="target-kicker">{isFull ? 'VOLL' : parsed.kicker}</span>
                    <strong
                      className={
                        parsed.kind === 'sbull' || parsed.kind === 'bull' ? 'is-text-target' : ''
                      }
                    >
                      {parsed.label}
                    </strong>
                  </div>
                );
              })}

              {board.flatMap((row, rowIndex) =>
                row.map((cell, columnIndex) => {
                  const win = isWinCell(rowIndex, columnIndex);
                  return (
                    <div
                      className={`cell ${hasWinner && !win ? 'dimmed' : ''}`}
                      key={`${rowIndex}-${columnIndex}`}
                    >
                      {cell && (
                        <Mark
                          player={cell}
                          playerName={cell === 1 ? p1Name : p2Name}
                          className={win ? 'winning-chip' : ''}
                        />
                      )}
                    </div>
                  );
                })
              )}
              <div className="grid-base" />
            </div>
          </div>

          <div
            className={`arena-player p2 ${
              activePlayer === 2 || winner === 2 ? 'active' : ''
            }`}
          >
            <h2>
              <span>{p2Line1}</span>
              {p2Line2 && <span>{p2Line2}</span>}
            </h2>
            <div className="arena-player-chip">
              <Mark player={2} playerName={p2Name} />
            </div>
            {winner === 2 && <div className="turn-badge">🏆 SIEGER!</div>}
          </div>
        </section>

        <footer className="arena-footer">
          <span>DARTS FUN ARENA</span>
          <p>
            <i /> 4 IN EINER REIHE GEWINNT · JEDER TREFFER = 1 CHIP · ZIELWECHSEL ALLE 3 AUFNAHMEN
          </p>
          <span>CONNECT 4</span>
        </footer>
      </main>
    </div>
  );
}
