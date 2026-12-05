'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Maximize2, Minimize2 } from 'lucide-react';
import { UnifiedLiveState } from '@/app/api/live/board/route';
import HolographicStellenCheckenCockpit from '@/components/HolographicStellenCheckenCockpit';
import HolographicFussballCockpit from '@/components/HolographicFussballCockpit';
import HolographicCheckoutBattleCockpit from '@/components/HolographicCheckoutBattleCockpit';
import HolographicPdcChallengeCockpit from '@/components/HolographicPdcChallengeCockpit';
import HolographicScoringLeiterCockpit from '@/components/HolographicScoringLeiterCockpit';
import HolographicDarts99Cockpit from '@/components/HolographicDarts99Cockpit';
import HolographicTannenbaumCockpit from '@/components/HolographicTannenbaumCockpit';
import { createInitialPlayerState } from '@/app/special/tannenbaum/types';
import HolographicAdventskalenderCockpit from '@/components/HolographicAdventskalenderCockpit';
import {
  createInitialAdventsPlayerState,
  createShuffledDoors,
} from '@/app/special/adventskalender/types';
import HolographicDartsGolfCockpit from '@/components/HolographicDartsGolfCockpit';
import {
  createInitialGolfPlayerState,
  generateGolfCourse,
} from '@/app/special/dartsgolf/types';
import HolographicDartsRallyCockpit from '@/components/HolographicDartsRallyCockpit';
import { createInitialRallyState } from '@/app/special/dartsrally/types';
import HolographicCricketCockpit from '@/components/HolographicCricketCockpit';
import HolographicConnect4Cockpit from '@/components/HolographicConnect4Cockpit';
import { getPlayerBySlug, isPlayerSlug } from '@/lib/playerSlugs';

interface UnifiedBoardLiveProps {
  initialBoardId?: string;
}

// Zeitgesteuerter Herbstmeister-Wartescreen (12 Stunden aktiv auf Board 1–5)
const HERBSTMEISTER_BOARD_IDS = new Set(['1', '2', '3', '4', '5']);
const HERBSTMEISTER_UNTIL_MS = Date.parse('2026-11-28T11:05:00+01:00');

const TARGET_ANGLES: Record<string, { angle: number; color: string; label: string }> = {
  D20: { angle: 0, color: '#ff3366', label: 'Tops · Doppel 20' },
  D10: { angle: 108, color: '#ff3366', label: 'Halb-Tops · Doppel 10' },
  D16: { angle: 234, color: '#ff3366', label: 'Favorit · Doppel 16' },
  D8: { angle: 252, color: '#ff3366', label: 'Halb-16 · Doppel 8' },
  D4: { angle: 54, color: '#ff3366', label: 'Finish-Doppel · Doppel 4' },
};

// Hilfsfunktion zur Verhinderung von Race-Conditions und veralteten Geister-Paketen
function mergeIncomingLiveState(prev: UnifiedLiveState, incoming: UnifiedLiveState): UnifiedLiveState {
  if (!incoming || typeof incoming !== 'object') return prev;

  // Defekte Pakete ohne gameType und status verwerfen (außer explizites Reset)
  if (!incoming.gameType && !incoming.status && (incoming as any).reset !== true) {
    return prev;
  }

  const isIncomingIdle =
    incoming.status === 'idle' ||
    incoming.gameType === 'idle' ||
    (incoming as any).reset === true;

  // 1. Standby / Reset Befehle IMMER sofort annehmen!
  if (isIncomingIdle) {
    return {
      ...incoming,
      status: 'idle',
      gameType: 'idle',
      updatedAt: incoming.updatedAt || Date.now(),
    };
  }

  // 2. Wenn incoming älter ist als der aktuellste Zeitstempel -> veraltetes Paket verwerfen!
  if (prev.updatedAt && incoming.updatedAt && incoming.updatedAt < prev.updatedAt) {
    return prev;
  }

  // 3. Schutz vor teilweisen / leeren Heartbeats: niemals bekannte Namen/Spieldaten überschreiben
  if (
    prev.status === 'playing' &&
    prev.sessionId === incoming.sessionId &&
    prev.gameType === incoming.gameType &&
    (!incoming.p1Name || (incoming as any).heartbeat === true)
  ) {
    return {
      ...prev,
      ...incoming,
      p1Name: incoming.p1Name || prev.p1Name,
      p2Name: incoming.p2Name || prev.p2Name,
    };
  }

  return incoming;
}

export default function UnifiedBoardLiveClient({ initialBoardId = '1' }: UnifiedBoardLiveProps) {
  const [boardId, setBoardId] = useState<string>(() => {
    const cleanInitial = (initialBoardId || '1').trim().toLowerCase();
    if (typeof window !== 'undefined' && cleanInitial === '1') {
      const saved = localStorage.getItem('lions_monitor_board');
      if (saved && (['1', '2', '3', '4', '5'].includes(saved) || isPlayerSlug(saved))) {
        return saved.toLowerCase();
      }
    }
    return cleanInitial;
  });
  const [liveState, setLiveState] = useState<UnifiedLiveState>({
    boardId: (initialBoardId || '1').trim().toLowerCase(),
    status: 'idle',
    gameType: 'idle',
    updatedAt: 0,
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isHerbstmeisterActive, setIsHerbstmeisterActive] = useState<boolean>(
    () => Date.now() < HERBSTMEISTER_UNTIL_MS
  );
  const [customBackgroundUrl, setCustomBackgroundUrl] = useState<string | null>(null);
  const loadedUiVersionRef = useRef<string | null>(null);
  const isIdleRef = useRef<boolean>(true);

  useEffect(() => {
    isIdleRef.current = liveState.status === 'idle' || liveState.gameType === 'idle';
  }, [liveState.status, liveState.gameType]);

  // Synchronisiere boardId mit URL / localStorage
  const handleSelectBoard = (b: string) => {
    setBoardId(b);
    if (typeof window !== 'undefined') {
      localStorage.setItem('lions_monitor_board', b);
      window.history.replaceState(null, '', `/board/${b}`);
    }
  };

  // Digital-Uhr & automatischer 12-Stunden-Ablauf für den Herbstmeister-Wartescreen
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('de-DE', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setIsHerbstmeisterActive(now.getTime() < HERBSTMEISTER_UNTIL_MS);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // 1. BroadcastChannel Listener (für 0ms Latenz am selben Host)
  useEffect(() => {
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel(`lions_board_live_sync_${boardId}`);
        bc.onmessage = (event) => {
          if (event.data && typeof event.data === 'object') {
            setLiveState((prev) => mergeIncomingLiveState(prev, event.data));
          }
        };
      } catch (e) {}
    }
    return () => {
      bc?.close();
    };
  }, [boardId]);

  // 2. localStorage Event Listener
  useEffect(() => {
    const storageKey = `lions_board_live_sync_${boardId}`;
    const handleStorage = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setLiveState((prev) => mergeIncomingLiveState(prev, parsed));
        } catch (err) {}
      }
    };
    window.addEventListener('storage', handleStorage);
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setLiveState((prev) => mergeIncomingLiveState(prev, JSON.parse(raw)));
    } catch (err) {}
    return () => window.removeEventListener('storage', handleStorage);
  }, [boardId]);

  // 3. Adaptives API Polling für externe Smart-TVs / Fire TV Sticks:
  //    - Aktives Spiel: 1.0s (sofortige Reaktion beim Werfen)
  //    - Standby (Idle): 3.5s (~71% weniger Web- & DB-Anfragen im Leerlauf)
  useEffect(() => {
    let active = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const pollApi = async () => {
      try {
        const res = await fetch(`/api/live/board?board=${boardId}&_t=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (data) {
            if (data.uiVersion) {
              const incomingVersion = String(data.uiVersion);
              if (loadedUiVersionRef.current === null) {
                loadedUiVersionRef.current = incomingVersion;
              } else if (loadedUiVersionRef.current !== incomingVersion) {
                window.location.reload();
                return;
              }
            }
            const nextIdle = data.status === 'idle' || data.gameType === 'idle';
            isIdleRef.current = nextIdle;
            setLiveState((prev) => mergeIncomingLiveState(prev, data));
          }
        }
      } catch (e) {}

      if (active) {
        const nextDelayMs = isIdleRef.current ? 3500 : 1000;
        timeoutId = setTimeout(pollApi, nextDelayMs);
      }
    };

    pollApi();
    return () => {
      active = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [boardId]);

  // 3b. Hintergrundbild-Sync alle 30s für Standard-Board-Cockpit & Standby (global oder pro Board)
  useEffect(() => {
    let active = true;
    const fetchBackground = async () => {
      try {
        const res = await fetch(
          `/api/live/background?board=${encodeURIComponent(boardId)}&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (active) {
          setCustomBackgroundUrl(typeof data?.url === 'string' && data.url ? data.url : null);
        }
      } catch {}
    };

    fetchBackground();
    const interval = setInterval(fetchBackground, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [boardId]);

  // 4. Client-Watchdog: Wenn seit mehr als 20 Sekunden keine Pakete mehr vom Tablet eintreffen -> Auto-Standby
  useEffect(() => {
    const watchdog = setInterval(() => {
      setLiveState((prev) => {
        if (
          prev.status === 'playing' &&
          prev.updatedAt &&
          Date.now() - prev.updatedAt > 20000
        ) {
          return {
            boardId,
            sessionId: 'idle',
            status: 'idle',
            gameType: 'idle',
            gameTitle: 'Warte auf Spielbeginn...',
            scoreP1: 0,
            scoreP2: 0,
            updatedAt: Date.now(),
          };
        }
        return prev;
      });
    }, 2000);
    return () => clearInterval(watchdog);
  }, [boardId]);

  const p1Name = (liveState.p1Name || 'Spieler 1').trim();
  const p2Name = (liveState.p2Name || 'Gastspieler').trim();
  const is1vs1 = liveState.gameMode === '1vs1';
  const activePlayer = liveState.activePlayer || 1;
  const activeName = is1vs1 ? (activePlayer === 1 ? p1Name : p2Name) : p1Name;
  const playerInfo = getPlayerBySlug(boardId);

  // =========================================================================
  // 1. STANDBY SCREEN (Wenn kein Spiel aktiv ist)
  // =========================================================================
  if (liveState.status === 'idle' || liveState.gameType === 'idle') {
    const showHerbstmeisterScreen =
      isHerbstmeisterActive && HERBSTMEISTER_BOARD_IDS.has(boardId);

    if (showHerbstmeisterScreen) {
      return (
        <div className="fixed inset-0 z-50 w-full h-full bg-[#040a1c] text-white overflow-hidden select-none font-sans">
          {/* Vollbild 16:9 Herbstmeister-Grafik für externe Oche-Monitore */}
          <Image
            src="/herbstmeister-monitor.webp"
            alt="Lions Weyhausen – Herbstmeister BBDV 2. Kreisklasse 7"
            fill
            sizes="100vw"
            className="object-contain"
            priority
            unoptimized
          />

          {/* Dezente Kopfzeile: Board-Kennung links, Uhrzeit & Vollbild rechts */}
          <div className="pointer-events-none absolute top-3 left-4 right-4 z-10 flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#040a1c]/70 backdrop-blur-md border border-amber-400/35 shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
              <span className="text-sm sm:text-base font-black tracking-wider text-amber-300 font-mono">
                BOARD {boardId}
              </span>
              <span className="hidden sm:inline text-xs text-slate-300/90 font-mono border-l border-white/15 pl-2.5">
                Warte auf nächstes Spiel...
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-full bg-[#040a1c]/70 backdrop-blur-md border border-white/15 font-mono text-xs sm:text-sm text-amber-200/95 shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
                {currentTime}
              </div>
              <button
                onClick={toggleFullscreen}
                className="p-2 rounded-full bg-[#040a1c]/70 hover:bg-[#0b1638]/90 backdrop-blur-md border border-white/15 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer shadow-[0_6px_24px_rgba(0,0,0,0.6)]"
                title={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Kompakte Kanal-Leiste unten mittig (stört die Grafik nicht) */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-[#040a1c]/75 backdrop-blur-md border border-amber-400/25 shadow-[0_8px_30px_rgba(0,0,0,0.75)]">
            <span className="text-[11px] text-amber-200/80 font-mono font-bold tracking-wider mr-1">
              KANAL:
            </span>
            {['1', '2', '3', '4', '5'].map((b) => (
              <button
                key={b}
                onClick={() => handleSelectBoard(b)}
                className={`w-8 h-8 rounded-lg font-mono text-xs font-black transition-all cursor-pointer ${
                  boardId === b
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.7)] scale-105'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-white/15'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (customBackgroundUrl) {
      return (
        <div className="fixed inset-0 z-50 w-full h-full bg-[#040711] text-white overflow-hidden select-none font-sans">
          <img
            src={customBackgroundUrl}
            alt={`Lions Weyhausen Live-Monitor Board ${boardId}`}
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Dezente Kopfzeile: Board-Kennung links, Uhrzeit & Vollbild rechts */}
          <div className="pointer-events-none absolute top-3 left-4 right-4 z-10 flex items-center justify-between gap-3">
            <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#040711]/70 backdrop-blur-md border border-emerald-400/35 shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.9)]" />
              <span className="text-sm sm:text-base font-black tracking-wider text-emerald-300 font-mono">
                {playerInfo ? `${playerInfo.slug.toUpperCase()} · ${playerInfo.name}` : `BOARD ${boardId}`}
              </span>
              <span className="hidden sm:inline text-xs text-slate-300/90 font-mono border-l border-white/15 pl-2.5">
                Warte auf nächstes Spiel...
              </span>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-full bg-[#040711]/70 backdrop-blur-md border border-white/15 font-mono text-xs sm:text-sm text-slate-200 shadow-[0_6px_24px_rgba(0,0,0,0.6)]">
                {currentTime}
              </div>
              <button
                onClick={toggleFullscreen}
                className="p-2 rounded-full bg-[#040711]/70 hover:bg-slate-900/90 backdrop-blur-md border border-white/15 text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer shadow-[0_6px_24px_rgba(0,0,0,0.6)]"
                title={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
                aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild aktivieren'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Kompakte Kanal-Leiste unten mittig */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-4 py-1.5 rounded-2xl bg-[#040711]/75 backdrop-blur-md border border-white/15 shadow-[0_8px_30px_rgba(0,0,0,0.75)]">
            <span className="text-[11px] text-slate-300 font-mono font-bold tracking-wider mr-1">
              KANAL:
            </span>
            {['1', '2', '3', '4', '5'].map((b) => (
              <button
                key={b}
                onClick={() => handleSelectBoard(b)}
                className={`w-8 h-8 rounded-lg font-mono text-xs font-black transition-all cursor-pointer ${
                  boardId === b
                    ? 'bg-emerald-500 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.7)] scale-105'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-white/15'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="fixed inset-0 z-50 w-full h-full bg-[#040711] text-white flex flex-col justify-between p-6 sm:p-12 overflow-hidden select-none font-sans">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute top-[-20%] left-[20%] w-[55vw] h-[55vw] bg-cyan-600/10 rounded-full blur-[140px]" />
          <div className="absolute bottom-[-15%] right-[15%] w-[45vw] h-[45vw] bg-emerald-600/10 rounded-full blur-[140px]" />
          <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:40px_40px] opacity-40" />
        </div>

        <div className="relative z-10 flex items-center justify-between w-full border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            {playerInfo ? (
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400 text-cyan-300 font-mono text-xs sm:text-sm font-bold tracking-widest shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                  PERSÖNLICHER MONITOR
                </span>
                <span className="text-xl sm:text-2xl font-black tracking-wider text-white font-mono uppercase">
                  {playerInfo.name} <span className="text-cyan-400">({playerInfo.slug.toUpperCase()})</span>
                </span>
              </div>
            ) : (
              <span className="text-xl sm:text-2xl font-black tracking-wider text-cyan-400 font-mono">
                BOARD {boardId}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 font-mono text-xs text-slate-400">
            <span>{currentTime}</span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center justify-center text-center space-y-6 sm:space-y-8 my-auto">
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 md:w-[400px] md:h-[400px] lg:w-[460px] lg:h-[460px] xl:w-[520px] xl:h-[520px] max-h-[48vh] filter drop-shadow-[0_0_70px_rgba(6,182,212,0.65)] transition-all">
            <Image src="/logo.png" alt="Lions Weyhausen" fill sizes="(max-width: 640px) 256px, (max-width: 1024px) 400px, 520px" className="object-contain" priority />
          </div>

          <div className="space-y-3 max-w-xl">
            <p className="text-xl sm:text-3xl text-cyan-300 font-mono tracking-widest animate-pulse font-black drop-shadow-[0_0_20px_rgba(6,182,212,0.5)]">
              {playerInfo
                ? `Warte auf Spielbeginn von ${playerInfo.name}...`
                : `Warte auf Spielbeginn am Board ${boardId}...`}
            </p>
            <span className="text-sm sm:text-base text-slate-300 block pt-1 font-medium">
              {playerInfo
                ? `Starte einfach am Tablet mit deinem Login (${playerInfo.name}). Dieser Bildschirm schaltet automatisch um.`
                : `Starte einfach ein beliebiges Spiel am Tablet. Der Bildschirm schaltet automatisch um.`}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <span className="text-xs text-slate-400 font-mono mr-2">KANAL:</span>
            {['1', '2', '3', '4', '5'].map((b) => (
              <button
                key={b}
                onClick={() => handleSelectBoard(b)}
                className={`w-10 h-10 rounded-xl font-mono text-sm font-black transition-all cursor-pointer ${
                  boardId === b
                    ? 'bg-cyan-500 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.6)] scale-110'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-white/10'
                }`}
              >
                {b}
              </button>
            ))}
            {playerInfo && (
              <button
                key={playerInfo.slug}
                onClick={() => handleSelectBoard(playerInfo.slug)}
                className={`px-3 h-10 rounded-xl font-mono text-sm font-black transition-all cursor-pointer ${
                  boardId === playerInfo.slug
                    ? 'bg-cyan-500 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.6)] scale-105'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-white/10'
                }`}
              >
                {playerInfo.slug.toUpperCase()}
              </button>
            )}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 font-mono border-t border-white/10 pt-4">
          <span>{playerInfo ? `PERSÖNLICHER MONITOR · ${playerInfo.slug.toUpperCase()}` : 'AUTO-SWITCHING LIVE BOARD'}</span>
          <span>CHECKOUT BATTLE · PDC CHALLENGE · FUßBALL · STELLEN &amp; CHECKEN · SCORING-LEITER · 99 DARTS</span>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. SPIEL: CHECKOUT BATTLE (DOPPELQUOTE)
  // =========================================================================
  if (liveState.gameType === 'doppelquote') {
    const curTarget = liveState.currentTarget || 'D20';
    const activeStats = is1vs1
      ? activePlayer === 1
        ? liveState.p1Stats
        : liveState.p2Stats
      : liveState.p1Stats;
    const curQuote = activeStats?.quote ?? 0;
    const curHits = activeStats?.hits ?? 0;
    const curThrown = activeStats?.thrown ?? 0;

    return (
      <HolographicCheckoutBattleCockpit
        boardId={boardId}
        boardLabel={
          playerInfo ? `${playerInfo.slug.toUpperCase()} · ${playerInfo.name}` : undefined
        }
        activeName={activeName}
        is1vs1={is1vs1}
        activePlayer={activePlayer}
        currentTarget={curTarget}
        currentRound={liveState.currentRound || 1}
        totalRounds={10}
        quote={curQuote}
        hits={curHits}
        thrown={curThrown}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 3. SPIEL: PDC CHALLENGE
  // =========================================================================
  if (liveState.gameType === 'pdc_challenge') {
    const curTarget = liveState.currentTarget || 'D20';
    const curScore = is1vs1 ? (activePlayer === 1 ? liveState.scoreP1 : liveState.scoreP2) ?? 0 : liveState.scoreP1 ?? 0;
    const curVisit = liveState.currentVisit || 1;
    const totalVisits = liveState.totalVisits || 26;

    return (
      <HolographicPdcChallengeCockpit
        boardId={boardId}
        boardLabel={playerInfo ? `${playerInfo.slug.toUpperCase()} · ${playerInfo.name}` : undefined}
        activeName={activeName}
        is1vs1={is1vs1}
        activePlayer={activePlayer}
        currentPart={(liveState.currentPart as 1 | 2 | 3) || 1}
        currentTarget={curTarget}
        currentScore={curScore}
        currentVisit={curVisit}
        totalVisits={totalVisits}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 4. SPIEL: FUßBALL DARTS (NEUES ARENA-COCKPIT)
  // =========================================================================
  if (liveState.gameType === 'fussball') {
    const scoreP1 = liveState.scoreP1 ?? 0;
    const scoreP2 = liveState.scoreP2 ?? 0;
    const targetGoals = liveState.targetGoals ?? 5;
    const ballPossession: 1 | 2 | null =
      liveState.ballPossession === 1 || liveState.ballPossession === 2
        ? liveState.ballPossession
        : null;
    const activeFootballName =
      ballPossession === 1 ? p1Name : ballPossession === 2 ? p2Name : activeName;
    const isFussball1vs1 = liveState.gameMode === '1vs1' || liveState.gameMode === '1vsComputer' || liveState.gameMode === 'bot' || (liveState.gameMode !== 'solo' && !!liveState.p2Name);

    return (
      <HolographicFussballCockpit
        boardId={boardId}
        boardLabel={playerInfo ? `${playerInfo.slug.toUpperCase()} · ${playerInfo.name}` : undefined}
        p1Name={p1Name}
        p2Name={p2Name}
        activeName={activeFootballName}
        is1vs1={isFussball1vs1}
        activePlayer={activePlayer}
        scoreP1={scoreP1}
        scoreP2={scoreP2}
        targetGoals={targetGoals}
        ballPossession={ballPossession}
        fussballStats={liveState.fussballStats || liveState.fussballData?.stats}
        activeTarget={liveState.currentTarget}
        gameMode={liveState.gameMode}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 5. SPIEL: STELLEN & CHECKEN
  // =========================================================================
  if (liveState.gameType === 'stellen_checken') {
    const curNum = liveState.currentNumber ?? 64;
    const curRoute = liveState.recommendedRoute || 'T16 ➔ D8';
    const curChecks = is1vs1 ? (activePlayer === 1 ? liveState.p1Checks : liveState.p2Checks) ?? 0 : liveState.p1Checks ?? 0;
    const curVisit = liveState.currentVisit ?? 1;

    return (
      <HolographicStellenCheckenCockpit
        boardId={boardId}
        boardLabel={playerInfo ? `${playerInfo.slug.toUpperCase()} · ${playerInfo.name}` : undefined}
        activeName={activeName}
        is1vs1={is1vs1}
        activePlayer={activePlayer}
        currentVisit={curVisit}
        totalVisits={15}
        currentNumber={curNum}
        recommendedRoute={curRoute}
        checksCount={curChecks}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 6. SPIEL: SCORING-LEITER (41–140)
  // =========================================================================
  if (liveState.gameType === 'scoring_leiter') {
    return (
      <HolographicScoringLeiterCockpit
        boardId={boardId}
        boardLabel={playerInfo ? `${playerInfo.slug.toUpperCase()} · ${playerInfo.name}` : undefined}
        p1Name={p1Name}
        p2Name={p2Name}
        activeName={activeName}
        is1vs1={is1vs1}
        activePlayer={activePlayer}
        currentLevelIndex={liveState.currentLevelIndex ?? 0}
        currentNumber={liveState.currentNumber ?? 41}
        hitsInLevel={liveState.hitsInLevel ?? 0}
        levelVisits={Array.isArray(liveState.levelVisits) ? liveState.levelVisits : []}
        currentVisit={liveState.currentVisit ?? 1}
        eliminated={Boolean(liveState.eliminated)}
        clearedAll={Boolean(liveState.clearedAll)}
        p1LevelIndex={liveState.p1LevelIndex ?? liveState.currentLevelIndex ?? 0}
        p1HitsInLevel={liveState.p1HitsInLevel ?? 0}
        p1LevelVisits={Array.isArray(liveState.p1LevelVisits) ? liveState.p1LevelVisits : []}
        p1Eliminated={Boolean(liveState.p1Eliminated)}
        p1ClearedAll={Boolean(liveState.p1ClearedAll)}
        p2LevelIndex={liveState.p2LevelIndex ?? 0}
        p2HitsInLevel={liveState.p2HitsInLevel ?? 0}
        p2LevelVisits={Array.isArray(liveState.p2LevelVisits) ? liveState.p2LevelVisits : []}
        p2Eliminated={Boolean(liveState.p2Eliminated)}
        p2ClearedAll={Boolean(liveState.p2ClearedAll)}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 7. SPIEL: 99 DARTS CHALLENGE (20 / 19 / 18)
  // =========================================================================
  if (liveState.gameType === 'darts_99') {
    const d99 = liveState.darts99Data || {};
    const defaultStats = {
      totalPoints: 0,
      dartsThrown: 0,
      currentRound: 1,
      currentTurnDarts: [],
      singles: 0,
      doubles: 0,
      triples: 0,
      misses: 0,
      hitQuote: 0,
      pointsPerDart: 0,
      finished: false,
    };

    return (
      <HolographicDarts99Cockpit
        boardId={boardId}
        boardLabel={playerInfo ? `${playerInfo.slug.toUpperCase()} · ${playerInfo.name}` : undefined}
        p1Name={p1Name}
        p2Name={p2Name}
        activeName={activeName}
        is1vs1={is1vs1}
        activePlayer={activePlayer}
        targetNumber={Number(d99.targetNumber || liveState.currentNumber || 20)}
        p1Stats={d99.p1 || defaultStats}
        p2Stats={d99.p2 || defaultStats}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 8. SPIEL: LIONS TANNENBAUM
  // =========================================================================
  if (liveState.gameType === 'tannenbaum') {
    const tb = liveState.tannenbaumData || {};
    const fallbackPlayer = createInitialPlayerState();

    return (
      <HolographicTannenbaumCockpit
        boardId={boardId}
        p1Name={p1Name}
        p2Name={p2Name}
        activeName={activeName}
        is1vs1={is1vs1}
        activePlayer={activePlayer}
        roundNumber={Number(tb.roundNumber || liveState.currentRound || 1)}
        tripleExtinguishEnabled={tb.tripleExtinguishEnabled ?? true}
        starTarget={tb.starTarget === 'D20' ? 'D20' : 'BULL'}
        winCondition={tb.winCondition === 'all_11' ? 'all_11' : 'majority_6'}
        p1={tb.p1 || fallbackPlayer}
        p2={tb.p2 || fallbackPlayer}
        lastAction={tb.lastAction ?? null}
        winnerPlayer={tb.winnerPlayer ?? null}
        winnerName={tb.winnerName ?? null}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 9. SPIEL: DER VERHEXTE ADVENTSKALENDER
  // =========================================================================
  if (liveState.gameType === 'adventskalender') {
    const ak = liveState.adventskalenderData || {};
    const fallbackPlayer = createInitialAdventsPlayerState();
    const fallbackDoors = Array.isArray(ak.doors) && ak.doors.length === 24
      ? ak.doors
      : createShuffledDoors(is1vs1 ? '1vs1' : 'solo');

    return (
      <HolographicAdventskalenderCockpit
        boardId={boardId}
        p1Name={p1Name}
        p2Name={p2Name}
        activeName={activeName}
        is1vs1={is1vs1}
        activePlayer={activePlayer}
        roundNumber={Number(ak.roundNumber || liveState.currentRound || 1)}
        maxRounds={ak.maxRounds ?? null}
        isSuddenDeath={Boolean(ak.isSuddenDeath)}
        doors={fallbackDoors}
        p1={ak.p1 || fallbackPlayer}
        p2={ak.p2 || fallbackPlayer}
        lastAction={ak.lastAction ?? null}
        winnerPlayer={ak.winnerPlayer ?? null}
        winnerName={ak.winnerName ?? null}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 12. SPIEL: LIONS DARTS-GOLF (18 HOLES)
  // =========================================================================
  if (liveState.gameType === 'dartsgolf') {
    const dg = liveState.dartsgolfData || {};
    const holesCount = dg.holesCount === 9 ? 9 : 18;
    const courseHoles =
      Array.isArray(dg.holes) && dg.holes.length > 0
        ? dg.holes
        : generateGolfCourse(holesCount);
    const fallbackPlayer = createInitialGolfPlayerState(courseHoles[0]?.startDistance || 90);

    return (
      <HolographicDartsGolfCockpit
        boardId={boardId}
        p1Name={p1Name}
        p2Name={p2Name || 'Computer'}
        activePlayer={activePlayer}
        holesCount={holesCount}
        currentHoleIndex={Number(dg.currentHoleIndex || 0)}
        coursePar={Number(dg.coursePar || (holesCount === 9 ? 36 : 72))}
        holes={courseHoles}
        isComputer={Boolean(dg.isComputer)}
        computerLevel={dg.computerLevel || 'clubmeister'}
        p1={dg.p1 || fallbackPlayer}
        p2={dg.p2 || fallbackPlayer}
        players={dg.players}
        isEqualizingTurn={Boolean(dg.isEqualizingTurn)}
        isGameFinished={Boolean(dg.isGameFinished || liveState.status === 'completed')}
        lastAction={dg.lastAction ?? null}
        winnerPlayer={dg.winnerPlayer ?? null}
        winnerName={dg.winnerName ?? null}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 13. SPIEL: DARTS RALLY
  // =========================================================================
  if (liveState.gameType === 'dartsrally') {
    const dr = liveState.dartsrallyData || {};
    const fallbackRally = createInitialRallyState({
      boardId,
      targetDistance:
        dr.targetDistance === 750 || dr.targetDistance === 1500
          ? dr.targetDistance
          : 1000,
      gameMode:
        dr.gameMode === 'board_vs_board' ? 'board_vs_board' : 'single_board',
    });

    const rallyState =
      dr && dr.team1 && dr.team2
        ? dr
        : {
            ...fallbackRally,
            team1: {
              ...fallbackRally.team1,
              score: Number(dr.teamRedScore ?? liveState.scoreP1 ?? 0),
            },
            team2: {
              ...fallbackRally.team2,
              score: Number(dr.teamGoldScore ?? liveState.scoreP2 ?? 0),
            },
            winnerTeam:
              dr.winnerTeam === 1 || dr.winnerTeam === 'red'
                ? 1
                : dr.winnerTeam === 2 || dr.winnerTeam === 'gold'
                ? 2
                : null,
          };

    return (
      <HolographicDartsRallyCockpit
        boardId={boardId}
        rally={rallyState}
        currentTime={currentTime}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 14. SPIEL: DARTS CRICKET
  // =========================================================================
  if (liveState.gameType === 'cricket') {
    const cd = liveState.cricketData || {};
    return (
      <HolographicCricketCockpit
        boardId={boardId}
        data={cd}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // =========================================================================
  // 15. SPIEL: DARTS CONNECT 4
  // =========================================================================
  if (liveState.gameType === 'connect4') {
    const c4 = liveState.connect4Data || {};
    return (
      <HolographicConnect4Cockpit
        boardId={boardId}
        data={c4}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  // Fallback (niemals komplett schwarz rendern)
  return (
    <div className="fixed inset-0 z-50 bg-[#040711] text-slate-300 flex items-center justify-center font-mono text-sm select-none">
      BOARD {boardId} · Synchronisiere Live-Ansicht...
    </div>
  );
}
