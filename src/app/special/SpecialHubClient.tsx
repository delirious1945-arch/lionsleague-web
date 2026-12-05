'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { UserSession } from '@/app/actions';
import { getBoardNumberFromSessionName } from '@/lib/session';
import {
  getBoardDisplayName,
  getPlayerSlug,
  isPlayerSlug,
} from '@/lib/playerSlugs';
import {
  SPECIAL_GAMES_CATALOG,
  SPECIAL_GAMES_STORAGE_KEY,
  SpecialGameId,
  getDefaultEnabledMap,
  loadEnabledMap,
} from '@/lib/specialGamesConfig';
import './SpecialArenaHub.css';

interface SpecialHubClientProps {
  user: UserSession;
  initialBoard?: string | null;
}

export default function SpecialHubClient({
  user,
  initialBoard,
}: SpecialHubClientProps) {
  const sessionBoardNum = getBoardNumberFromSessionName(user?.name);
  const userSlug = user?.name ? getPlayerSlug(user.name) : null;
  const validUserSlug = userSlug && isPlayerSlug(userSlug) ? userSlug : null;

  const [activeBoard] = useState<string>(() => {
    if (sessionBoardNum) return sessionBoardNum;
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const urlBoard = urlParams.get('board')?.trim().toLowerCase();
      if (urlBoard && (['1', '2', '3', '4', '5'].includes(urlBoard) || isPlayerSlug(urlBoard))) {
        return urlBoard;
      }
      if (validUserSlug) return validUserSlug;
      const saved = (
        localStorage.getItem('lions_tablet_board') ||
        localStorage.getItem('lions_active_board') ||
        localStorage.getItem('lions_active_board_tannenbaum') ||
        localStorage.getItem('lions_active_board_adventskalender') ||
        localStorage.getItem('lions_active_board_dartsgolf') ||
        localStorage.getItem('lions_active_board_dartsrally')
      )
        ?.trim()
        .toLowerCase();
      if (saved && (['1', '2', '3', '4', '5'].includes(saved) || isPlayerSlug(saved))) {
        return saved;
      }
    }
    const cleanInit = initialBoard?.trim().toLowerCase();
    return cleanInit && (['1', '2', '3', '4', '5'].includes(cleanInit) || isPlayerSlug(cleanInit))
      ? cleanInit
      : sessionBoardNum || validUserSlug || '1';
  });

  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [releaseModalOpen, setReleaseModalOpen] = useState<boolean>(false);
  const [enabledGames, setEnabledGames] = useState<Record<SpecialGameId, boolean>>(
    getDefaultEnabledMap
  );
  const menuRef = useRef<HTMLDivElement>(null);

  // Freigegebene Spiele hydration-sicher aus localStorage laden
  useEffect(() => {
    setEnabledGames(loadEnabledMap());
  }, []);

  // Burger-Menü bei Klick außerhalb schließen
  useEffect(() => {
    const closeMenu = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', closeMenu);
    return () => window.removeEventListener('pointerdown', closeMenu);
  }, []);

  // Standby-Signal an das gekoppelte Board senden
  useEffect(() => {
    try {
      const idlePayload = {
        boardId: activeBoard,
        sessionId: 'idle',
        status: 'idle',
        reset: true,
        updatedAt: Date.now(),
      };
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const masterBc = new BroadcastChannel(`lions_board_live_sync_${activeBoard}`);
        masterBc.postMessage(idlePayload);
        masterBc.close();
      }
      localStorage.setItem(`lions_board_live_sync_${activeBoard}`, JSON.stringify(idlePayload));
      fetch('/api/live/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(idlePayload),
      }).catch(() => {});
    } catch {}
  }, [activeBoard]);

  const toggleGameRelease = (id: SpecialGameId) => {
    setEnabledGames((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(SPECIAL_GAMES_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const visibleGames = SPECIAL_GAMES_CATALOG.filter((game) => enabledGames[game.id]);

  return (
    <div className="dfa-arena-scope">
      <main className="arena">
        <header className="header">
          <div className="brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="logo"
              src="/images/arena/darts-fun-arena-logo.jpg"
              alt="Darts Fun Arena Logo"
            />
            <span>Darts Fun Arena</span>
          </div>

          <div className="menu-container" ref={menuRef}>
            <button
              className="burger"
              type="button"
              aria-label="Menü öffnen"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>

            {menuOpen && (
              <nav className="menu" aria-label="Hauptmenü">
                <Link
                  href="/weihnachtsfeier"
                  className="menu-item"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>🏆 Weihnachts-Ranking</span>
                  <small>11.12. · Live</small>
                </Link>

                <Link
                  href={`/board/${activeBoard}`}
                  target="_blank"
                  className="menu-item"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>📺 Monitoransicht</span>
                  <small>{getBoardDisplayName(activeBoard)}</small>
                </Link>

                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    setReleaseModalOpen(true);
                  }}
                >
                  <span>🎛️ Spiele freigeben</span>
                  <small>
                    {visibleGames.length}/{SPECIAL_GAMES_CATALOG.length}
                  </small>
                </button>

                <Link
                  href="/einstellungen"
                  className="menu-item"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>⚙️ Einstellungen</span>
                </Link>

                <Link
                  href="/"
                  className="menu-item"
                  onClick={() => setMenuOpen(false)}
                >
                  <span>← Startseite</span>
                </Link>
              </nav>
            )}
          </div>
        </header>

        <section className="intro">
          <h1>Wähle dein Spiel</h1>
          <p>Tippe auf ein Spiel, um die Arena zu starten.</p>
        </section>

        {visibleGames.length > 0 ? (
          <section className="games" aria-label="Verfügbare Spiele">
            {visibleGames.map((game) => (
              <Link
                key={game.id}
                href={`${game.route}?board=${activeBoard}`}
                className="game"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={game.image} alt="" />
                <span className="game-copy">
                  <span className="meta">{game.meta}</span>
                  <strong>{game.name}</strong>
                  <span className="description">{game.description}</span>
                </span>
                <span className="arrow" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="m9 5.5 6.5 6.5L9 18.5" />
                  </svg>
                </span>
              </Link>
            ))}
          </section>
        ) : (
          <section className="dfa-empty-state">
            <h2>Aktuell keine Spiele freigegeben</h2>
            <p>Öffne das Menü oben rechts unter „Spiele freigeben“, um Module zu aktivieren.</p>
            <button type="button" onClick={() => setReleaseModalOpen(true)}>
              🎛️ Spiele jetzt freigeben
            </button>
          </section>
        )}

        {releaseModalOpen && (
          <div
            className="dfa-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Spiele freigeben"
          >
            <div className="dfa-modal">
              <div className="dfa-modal-head">
                <div>
                  <h2>Spiele freigeben</h2>
                  <p>
                    Nur freigegebene Spiele erscheinen mit ihrem Icon auf der Darts Fun Arena
                    Startseite.
                  </p>
                </div>
                <button
                  type="button"
                  className="dfa-modal-close"
                  aria-label="Dialog schließen"
                  onClick={() => setReleaseModalOpen(false)}
                >
                  ✕
                </button>
              </div>

              <div className="dfa-release-list">
                {SPECIAL_GAMES_CATALOG.map((game) => {
                  const isEnabled = enabledGames[game.id];
                  return (
                    <div key={game.id} className="dfa-release-row">
                      <div className="dfa-release-info">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={game.image} alt="" />
                        <div>
                          <strong>{game.name}</strong>
                          <span>{game.meta}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`dfa-toggle-btn ${isEnabled ? 'enabled' : 'disabled'}`}
                        onClick={() => toggleGameRelease(game.id)}
                      >
                        {isEnabled ? '✓ Freigegeben' : '✕ Gesperrt'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="dfa-modal-footer">
                <button
                  type="button"
                  className="dfa-modal-done"
                  onClick={() => setReleaseModalOpen(false)}
                >
                  Fertig
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
