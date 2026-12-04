'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ExternalLink } from 'lucide-react';
import {
  getBoardDisplayName,
  getPlayerBySlug,
  getPlayerSlug,
  isPlayerSlug,
} from '@/lib/playerSlugs';
import './SpecialGameHeader.css';

export interface SpecialGameHeaderUser {
  name?: string;
  role?: string;
  id?: number;
}

export interface SpecialGameHeaderProps {
  title: string;
  activeBoard: string;
  onSelectBoard?: (boardId: string) => void;
  allowPersonalOption?: boolean;
  currentUser?: SpecialGameHeaderUser | null;
  backHref?: string;
  onBack?: () => void;
  backLabel?: string;
  statusChips?: string[];
  rightExtra?: React.ReactNode;
  className?: string;
}

export default function SpecialGameHeader({
  title,
  activeBoard,
  onSelectBoard,
  allowPersonalOption = false,
  currentUser,
  backHref = '/special',
  onBack,
  backLabel = 'Zurück zur Event-Arena',
  statusChips,
  rightExtra,
  className = '',
}: SpecialGameHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isAdmin = currentUser?.role === 'admin';
  const userName = currentUser?.name?.trim() || '';
  const rawSlug = userName ? getPlayerSlug(userName) : null;
  const userPlayer = rawSlug && isPlayerSlug(rawSlug) ? getPlayerBySlug(rawSlug) : null;

  const boardLabel =
    activeBoard === 'personal'
      ? 'Persönlicher TV'
      : getBoardDisplayName(activeBoard);

  const liveMonitorHref =
    activeBoard === 'personal'
      ? userPlayer
        ? `/live/${userPlayer.slug}`
        : '/live/1'
      : `/live/${activeBoard}`;

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handlePick = (b: string) => {
    onSelectBoard?.(b);
    setMenuOpen(false);
  };

  return (
    <div className={`sgh-wrap ${className}`.trim()}>
      <header className="sgh-topbar">
        <div className="sgh-left">
          {onBack ? (
            <button
              type="button"
              className="sgh-icon-btn"
              onClick={onBack}
              aria-label={backLabel}
              title={backLabel}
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
            </button>
          ) : (
            <Link
              href={backHref}
              className="sgh-icon-btn"
              aria-label={backLabel}
              title={backLabel}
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
          )}

          <strong className="sgh-title">{title}</strong>

          {statusChips && statusChips.length > 0 && (
            <div className="sgh-chips">
              {statusChips.map((chip) => (
                <span key={chip} className="sgh-chip">
                  {chip}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="sgh-spacer" />

        <div className="sgh-actions">
          {rightExtra && <div className="sgh-extra">{rightExtra}</div>}

          {/* Pill 1: Gewähltes Tablet / Monitor (wie im Screenshot links) */}
          <div className="sgh-monitor-wrap" ref={menuRef}>
            <button
              type="button"
              className="sgh-pill"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              title={`Aktives Tablet / Monitor: ${boardLabel}`}
            >
              <span className="sgh-dot sgh-dot-mint" />
              <span className="sgh-pill-label">{boardLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {menuOpen && (
              <div className="sgh-dropdown" role="dialog" aria-label="Tablet / Monitor Übersicht">
                <div className="sgh-dropdown-title">
                  {onSelectBoard ? 'Tablet / Monitor wählen' : 'Gekoppeltes Tablet / Monitor'}
                </div>

                {onSelectBoard ? (
                  <div className="sgh-monitor-grid">
                    {userPlayer && !allowPersonalOption && (
                      <button
                        type="button"
                        onClick={() => handlePick(userPlayer.slug)}
                        className={`sgh-monitor-opt personal ${
                          activeBoard === userPlayer.slug ? 'active' : ''
                        }`}
                      >
                        👤 Mein Monitor ({userPlayer.slug.toUpperCase()})
                      </button>
                    )}
                    {allowPersonalOption && (
                      <button
                        type="button"
                        onClick={() => handlePick('personal')}
                        className={`sgh-monitor-opt personal ${
                          activeBoard === 'personal' ? 'active' : ''
                        }`}
                      >
                        👤 Persönlicher TV
                      </button>
                    )}
                    {['1', '2', '3', '4', '5'].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => handlePick(b)}
                        className={`sgh-monitor-opt ${activeBoard === b ? 'active' : ''}`}
                      >
                        Board {b}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="sgh-dropdown-note">
                    Automatisch gekoppelt mit <strong>{boardLabel}</strong>.
                  </div>
                )}

                <Link
                  href={liveMonitorHref}
                  target="_blank"
                  className="sgh-tv-link"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>TV-Monitor ({boardLabel}) öffnen</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Pill 2: Admin-Zugang vs. Normaler Spieler (wie im Screenshot rechts) */}
          <div
            className="sgh-pill"
            title={
              isAdmin
                ? `Angemeldet als ${userName || 'Admin'} · Admin-Zugang`
                : `Angemeldet als ${userName || 'Spieler'} · Normaler Spieler`
            }
          >
            <span className={`sgh-dot ${isAdmin ? 'sgh-dot-mint' : 'sgh-dot-player'}`} />
            <span className="sgh-pill-label">
              {isAdmin ? 'Admin-Zugang' : 'Spieler'}
            </span>
          </div>
        </div>
      </header>
    </div>
  );
}
