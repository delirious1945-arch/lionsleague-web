'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { UserSession } from '@/app/actions';
import { FileSpreadsheet, FileText, ChevronDown, ExternalLink } from 'lucide-react';
import { PlayerMonthProgress, LotteryWinner } from '@/lib/trainingLottery';
import {
  getPlayerSlug,
  getPlayerBySlug,
  isPlayerSlug,
  getBoardDisplayName,
} from '@/lib/playerSlugs';
import './TrainingArenaUX.css';

interface TrainingSelectionClientProps {
  user: UserSession;
  initialBoard?: string | null;
  monthProgress?: PlayerMonthProgress | null;
  bannerWinner?: LotteryWinner | null;
}

interface TrainingGameItem {
  id: string;
  uiId: string;
  startBtnUiId: string;
  title: string;
  subtitle: string;
  icon: string;
  badge: string;
  description: string;
  metadata: string[];
  color: 'cyan' | 'violet' | 'amber' | 'emerald' | 'rose' | 'blue';
  routeBase: string;
  downloads?: { label: string; href: string; kind: 'pdf' | 'xlsx' }[];
}

const TRAINING_GAMES: TrainingGameItem[] = [
  {
    id: 'checkout-battle',
    uiId: 'TRAINING.GAME_CHECKOUT.CARD',
    startBtnUiId: 'TRAINING.GAME_CHECKOUT.START_BTN',
    title: 'Checkout Battle',
    subtitle: 'Doppelquote',
    icon: '◎',
    badge: '150 Darts · Solo & 1vs1',
    description:
      'Trainiere systematisch die fünf wichtigsten Doppel-Felder im Ligaspiel: D20, D10, D16, D8 und D4. Jedes Feld wird 10 Runden (30 Darts) angeworfen.',
    metadata: ['D20 · D10 · D16 · D8 · D4', 'Liga-Fokus', '150 Darts'],
    color: 'cyan',
    routeBase: '/doppelquote',
    downloads: [
      { label: 'PDF Vorlage', href: '/Darts_Doppelquote_Trainingsblatt_A4.pdf', kind: 'pdf' },
      { label: 'Excel Vorlage', href: '/Darts_Doppelquote_Trainingsblatt_A4.xlsx', kind: 'xlsx' },
    ],
  },
  {
    id: 'pdc-challenge-routine',
    uiId: 'TRAINING.GAME_PDC.CARD',
    startBtnUiId: 'TRAINING.GAME_PDC.START_BTN',
    title: 'PDC Challenge Routine',
    subtitle: 'Profi-Training',
    icon: '◈',
    badge: '57 Darts · Solo & 1vs1',
    description:
      'Drei kompakte Profi-Sektionen kombinieren Shanghai 10–15, die Doppel-Runde D1–Bull und Shanghai 15–20 inklusive 8 Leistungsstufen von Weiß bis Gold.',
    metadata: ['3 Sektionen', '+100 Shanghai-Bonus', 'Weiß bis Gold'],
    color: 'violet',
    routeBase: '/training/pdc-challenge',
  },
  {
    id: 'fussball',
    uiId: 'TRAINING.GAME_FUSSBALL.CARD',
    startBtnUiId: 'TRAINING.GAME_FUSSBALL.START_BTN',
    title: 'Fußball',
    subtitle: 'Soccer Darts',
    icon: '◇',
    badge: 'Freie Tore · 1vs1 & Computer',
    description:
      'Erobere den Ball über Bullseye oder Single Bull und schieße auf beliebige Doppel zum Tor! Spiele 1-gegen-1 oder gegen 5 KI-Stufen von Kreisliga bis PDC Pro.',
    metadata: ['5 KI-Ligen', 'PDC Pro', '1vs1 & Bot'],
    color: 'amber',
    routeBase: '/training/fussball',
  },
  {
    id: 'stellen-checken',
    uiId: 'TRAINING.GAME_STELLEN_CHECKEN.CARD',
    startBtnUiId: 'TRAINING.GAME_STELLEN_CHECKEN.START_BTN',
    title: 'Stellen & Checken',
    subtitle: '3–101',
    icon: '✓',
    badge: '15 Aufnahmen · Solo & 1vs1',
    description:
      'Du hast pro Zielzahl eine Aufnahme (3 Darts) Zeit: Stelle dir dein Doppel und checke! 200 fest hinterlegte Zufalls-Sequenzen (#001–#200) garantieren 100 % faire Vergleiche.',
    metadata: ['3–101', '200 Sequenzen', '+1 bis +3 Pkt'],
    color: 'emerald',
    routeBase: '/training/stellen-checken',
  },
  {
    id: 'scoring-leiter',
    uiId: 'TRAINING.GAME_SCORING_LEITER.CARD',
    startBtnUiId: 'TRAINING.GAME_SCORING_LEITER.START_BTN',
    title: 'Scoring-Leiter',
    subtitle: '41–140',
    icon: '↗',
    badge: '8 Stufen · Solo & 1vs1',
    description:
      'Klettere über acht Scoring-Hürden (41 bis 140). Zwei Treffer innerhalb von 10 Aufnahmen bringen dich eine Stufe weiter – bei rechnerischem Aus ist das Spiel vorbei!',
    metadata: ['41–140', '2 Treffer / 10 Aufn.', 'K.o.-Modus'],
    color: 'rose',
    routeBase: '/training/scoring-leiter',
  },
  {
    id: '99-darts-challenge',
    uiId: 'TRAINING.GAME_99_DARTS.CARD',
    startBtnUiId: 'TRAINING.GAME_99_DARTS.START_BTN',
    title: '99 Darts Challenge',
    subtitle: '20 · 19 · 18',
    icon: '◉',
    badge: '99 Darts · Solo & 1vs1',
    description:
      'Wirf 99 Darts (33 Aufnahmen) auf deine gewählte Spitzenzahl 20, 19 oder 18 und sammle Punkte für Singles (+1), Doubles (+2) und Triples (+3).',
    metadata: ['Zahlen 20–18', 'Single bis Triple', '297 max.'],
    color: 'blue',
    routeBase: '/training/99-darts',
  },
];

type IconProps = { className?: string };

const ArrowLeftIcon = ({ className }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="m15 18-6-6 6-6" />
  </svg>
);

const ArrowUpRightIcon = ({ className }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M7 17 17 7M7 7h10v10" />
  </svg>
);

const MonitorIcon = ({ className }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <rect x="3" y="4" width="18" height="13" rx="2" />
    <path d="M8 21h8M12 17v4" />
  </svg>
);

const CloseIcon = ({ className }: IconProps) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export default function TrainingSelectionClient({
  user,
  initialBoard,
  monthProgress,
}: TrainingSelectionClientProps) {
  const userSlug = user?.name ? getPlayerSlug(user.name) : null;
  const userPlayer = userSlug ? getPlayerBySlug(userSlug) : null;

  const [activeBoard, setActiveBoard] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const urlBoard = urlParams.get('board')?.trim().toLowerCase();
      if (urlBoard && (['1', '2', '3', '4', '5'].includes(urlBoard) || isPlayerSlug(urlBoard))) {
        return urlBoard;
      }
      const saved = (
        localStorage.getItem('lions_tablet_board') ||
        localStorage.getItem('lions_active_board')
      )?.trim().toLowerCase();
      if (saved && (['1', '2', '3', '4', '5'].includes(saved) || isPlayerSlug(saved))) {
        return saved;
      }
      if (userSlug) {
        return userSlug;
      }
    }
    return initialBoard?.trim().toLowerCase() || userSlug || '1';
  });

  const [activeGame, setActiveGame] = useState<TrainingGameItem | null>(null);
  const [monitorMenuOpen, setMonitorMenuOpen] = useState<boolean>(false);
  const monitorMenuRef = useRef<HTMLDivElement | null>(null);

  // Automatische Kopplung beim Laden, falls noch kein aktives Board oder altes Board gesetzt ist
  useEffect(() => {
    if (userSlug && typeof window !== 'undefined') {
      const saved = localStorage.getItem('lions_active_board');
      if (!saved || saved === '1') {
        setActiveBoard(userSlug);
        localStorage.setItem('lions_active_board', userSlug);
        localStorage.setItem('lions_player_slug', userSlug);
        if (user?.name) {
          localStorage.setItem('lions_player_name', user.name);
        }
      }
    }
  }, [userSlug, user?.name]);

  // Schließe Monitor-Dropdown bei Klick außerhalb
  useEffect(() => {
    if (!monitorMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (monitorMenuRef.current && !monitorMenuRef.current.contains(e.target as Node)) {
        setMonitorMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [monitorMenuOpen]);

  const handleSelectBoard = (b: string) => {
    setActiveBoard(b);
    setMonitorMenuOpen(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('lions_tablet_board', b);
      localStorage.setItem('lions_active_board', b);
      localStorage.setItem('lions_active_board_pdc', b);
      localStorage.setItem('lions_active_board_fussball', b);
      localStorage.setItem('lions_active_board_stellen_checken', b);
      localStorage.setItem('lions_active_board_scoring_leiter', b);
      localStorage.setItem('lions_active_board_99_darts', b);
      window.history.replaceState(null, '', `/training?board=${b}`);
    }
  };

  // Beim Aufruf der Trainingsauswahl: Standby-Signal an das Board senden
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

  const completed = monthProgress?.completedGames ?? 0;
  const target = monthProgress?.targetGames ?? 40;
  const pct = Math.min(100, Math.round((completed / Math.max(1, target)) * 100));
  const boardDisplayName = getBoardDisplayName(activeBoard);

  return (
    <div className="training-ux-scope">
      <main className="app-shell">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />

        {/* 1. Topbar */}
        <header className="topbar" data-ui-id="TRAINING.NAV.BAR">
          <Link
            href="/"
            className="icon-button"
            aria-label="Zurück zur Startseite"
            data-ui-id="TRAINING.NAV.BACK_BTN"
          >
            <ArrowLeftIcon className="icon" />
          </Link>
          <div className="brand-copy" data-ui-id="TRAINING.HEADER.TITLE">
            <strong>Trainings-Arena</strong>
          </div>
          <div className="header-spacer" />

          <div className="topbar-actions">
            {/* Monitor-Auswahl im kompakten Pill-Stil direkt in der Topbar */}
            <div
              className="topbar-monitor-wrap"
              ref={monitorMenuRef}
              data-ui-id="TRAINING.TABLET_LOCK.BAR"
            >
              <button
                type="button"
                className="admin-button monitor-pill-btn"
                onClick={() => setMonitorMenuOpen((v) => !v)}
                aria-expanded={monitorMenuOpen}
                title="Verbundenen Monitor wechseln"
              >
                <span className="admin-dot" />
                <span className="monitor-pill-label">{boardDisplayName}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                    monitorMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {monitorMenuOpen && (
                <div className="monitor-dropdown" role="dialog" aria-label="Monitor wählen">
                  <div className="monitor-dropdown-title">Monitor / Board zuweisen</div>
                  <div className="monitor-options">
                    {userPlayer && (
                      <button
                        type="button"
                        onClick={() => handleSelectBoard(userPlayer.slug)}
                        className={`monitor-opt personal ${
                          activeBoard === userPlayer.slug ? 'active' : ''
                        }`}
                      >
                        👤 Mein Monitor ({userPlayer.slug.toUpperCase()})
                      </button>
                    )}
                    {['1', '2', '3', '4', '5'].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => handleSelectBoard(b)}
                        className={`monitor-opt ${activeBoard === b ? 'active' : ''}`}
                      >
                        Board {b}
                      </button>
                    ))}
                  </div>
                  <Link
                    href={`/board/${activeBoard}`}
                    target="_blank"
                    className="monitor-open-link"
                  >
                    <span>TV-Monitor ({activeBoard.toUpperCase()}) öffnen</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {user.role === 'admin' && (
              <Link
                href="/verwaltung?tab=training"
                className="admin-button"
                data-ui-id="TRAINING.LOTTERY.ADMIN_LINK"
              >
                <span className="admin-dot" />
                <span className="btn-text">Admin-Übersicht</span>
              </Link>
            )}
          </div>
        </header>

        {/* 2. Monatsverlosungs-Karte (Live-Daten) */}
        {monthProgress && (
          <section className="lottery-card" data-ui-id="TRAINING.LOTTERY.PROGRESS_CARD">
            <div className="lottery-prize">
              <span className="gift-icon">✦</span>
              <div>
                <span className="section-label gold">
                  Monatsverlosung · {monthProgress.monthLabel}
                </span>
                <h2>5 Freigetränke gewinnen</h2>
              </div>
            </div>

            <div className="lottery-progress">
              <div className="progress-copy">
                <span>Deine Chancen ({monthProgress.eligiblePlayersCount} qualifiziert)</span>
                <strong>
                  <b>{completed}</b> von {target} Spielen
                </strong>
              </div>
              <div className="progress-track">
                <span style={{ width: `${Math.max(pct, completed > 0 ? 4 : 2.5)}%` }} />
              </div>
              {monthProgress.isBlockedByPastWin ? (
                <p>ℹ️ Gewinnersperre aktiv (4-Monats-Regel)</p>
              ) : monthProgress.isQualified ? (
                <p className="qualified">✓ Im Lostopf für die Auslosung am 1. dabei!</p>
              ) : (
                <p>Noch {monthProgress.remainingGames} Spiele für dein nächstes Los</p>
              )}
            </div>

            <div className="lottery-date">
              <span>Nächste Ziehung</span>
              <strong>in {monthProgress.daysRemainingInMonth} Tagen</strong>
            </div>
          </section>
        )}

        {/* 4. 3-Spaltiges Spiele-Grid */}
        <section className="game-grid" data-ui-id="TRAINING.GAMES.GRID">
          {TRAINING_GAMES.map((game) => (
            <article className={`game-card ${game.color}`} key={game.id} data-ui-id={game.uiId}>
              <div className="game-top">
                <span className="game-icon">{game.icon}</span>
                <span className="game-badge">{game.badge}</span>
              </div>
              <div className="game-title">
                <h3>{game.title}</h3>
                <span>{game.subtitle}</span>
              </div>
              <p>{game.description}</p>
              <div className="meta-row">
                {game.metadata.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
              <button
                type="button"
                className="start-button"
                data-ui-id={game.startBtnUiId}
                onClick={() => setActiveGame(game)}
              >
                <span>Spiel starten</span>
                <ArrowUpRightIcon className="start-icon" />
              </button>
            </article>
          ))}
        </section>

        {/* 6. Start-Modal mit Live-Monitor-Wahl & Direktstart */}
        {activeGame && (
          <div
            className="modal-backdrop"
            role="presentation"
            onMouseDown={() => setActiveGame(null)}
          >
            <div
              className="game-modal"
              role="dialog"
              aria-modal="true"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="modal-close"
                onClick={() => setActiveGame(null)}
                aria-label="Schließen"
              >
                <CloseIcon className="icon" />
              </button>

              <span className={`game-icon modal-game-icon ${activeGame.color}`}>
                {activeGame.icon}
              </span>
              <span className="section-label">Bereit für dein Training?</span>
              <h2>{activeGame.title}</h2>
              <p>{activeGame.description}</p>

              {activeGame.downloads && activeGame.downloads.length > 0 && (
                <div className="modal-downloads">
                  {activeGame.downloads.map((dl) => (
                    <a
                      key={dl.href}
                      href={dl.href}
                      download
                      className="modal-download-chip"
                    >
                      {dl.kind === 'pdf' ? (
                        <FileText className="w-3.5 h-3.5 text-amber-300" />
                      ) : (
                        <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
                      )}
                      <span>{dl.label}</span>
                    </a>
                  ))}
                </div>
              )}

              <div className="modal-monitor">
                <div className="modal-monitor-left">
                  <MonitorIcon className="monitor-icon" />
                  <div className="modal-monitor-copy">
                    <span>Ausgabe auf</span>
                    <select
                      value={activeBoard}
                      onChange={(e) => handleSelectBoard(e.target.value)}
                      className="modal-monitor-select"
                      aria-label="Ausgabe-Monitor wählen"
                    >
                      {userPlayer && (
                        <option value={userPlayer.slug}>
                          Mein Monitor ({userPlayer.slug.toUpperCase()})
                        </option>
                      )}
                      {['1', '2', '3', '4', '5'].map((b) => (
                        <option key={b} value={b}>
                          Board {b} (TV)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <Link
                  href={`/board/${activeBoard}`}
                  target="_blank"
                  className="text-xs font-bold text-[#21d8b5] hover:underline shrink-0"
                >
                  TV öffnen ↗
                </Link>
              </div>

              <Link
                href={`${activeGame.routeBase}?board=${activeBoard}`}
                className="confirm-button"
                onClick={() => setActiveGame(null)}
              >
                <span>Training jetzt starten</span>
                <ArrowUpRightIcon className="start-icon" />
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
