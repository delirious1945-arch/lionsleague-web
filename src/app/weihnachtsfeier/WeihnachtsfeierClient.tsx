'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { EventLeaderboardResponse } from '@/lib/eventRankingShared';

interface WeihnachtsfeierClientProps {
  initialData: EventLeaderboardResponse;
  isAdmin?: boolean;
}

export default function WeihnachtsfeierClient({
  initialData,
  isAdmin = false,
}: WeihnachtsfeierClientProps) {
  const [data, setData] = useState<EventLeaderboardResponse>(initialData);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchLatest = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const res = await fetch('/api/event-ranking?_t=' + Date.now(), {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = (await res.json()) as EventLeaderboardResponse;
        setData(json);
      }
    } catch {
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(fetchLatest, 4000);
    let bc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        bc = new BroadcastChannel('lions_event_ranking_sync');
        bc.onmessage = () => fetchLatest();
      } catch {}
    }
    return () => {
      clearInterval(interval);
      bc?.close();
    };
  }, [fetchLatest]);

  useEffect(() => {
    const updateClock = () => {
      setCurrentTime(
        new Date().toLocaleTimeString('de-DE', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleDeleteMatch = async (id: number) => {
    if (!isAdmin || deletingId) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/event-ranking?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await fetchLatest();
      }
    } catch {
    } finally {
      setDeletingId(null);
    }
  };

  const podium = data.leaderboard.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#060b12] text-slate-100 px-4 py-4 sm:px-8 sm:py-6 flex flex-col gap-5">
      {/* Kopfzeile */}
      <header className="max-w-[1600px] w-full mx-auto flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          {!isFullscreen && (
            <Link
              href="/special"
              className="min-h-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center gap-2 text-xs font-bold text-slate-300"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Zur Fun Arena</span>
            </Link>
          )}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-amber-400">
              DARTS FUN ARENA · WEIHNACHTSFEIER 11.12.
            </div>
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-wide text-white">
              Live-Leaderboard (Platz 1–3 Preise)
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-extrabold uppercase tracking-wider flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>LIVE · {data.totalMatches} Spiele gewertet</span>
          </div>
          {currentTime && (
            <div className="hidden sm:block px-3 py-2 rounded-xl bg-white/5 border border-white/10 font-mono text-xs text-slate-300">
              {currentTime}
            </div>
          )}
          <button
            type="button"
            onClick={fetchLatest}
            title="Aktualisieren"
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center justify-center text-slate-300"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Vollbild beenden' : 'TV-Vollbild aktivieren'}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 inline-flex items-center justify-center text-slate-300"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Regel-Leiste */}
      <div className="max-w-[1600px] w-full mx-auto rounded-2xl bg-amber-500/10 border border-amber-400/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-amber-100">
        <div className="flex items-center gap-2 font-bold">
          <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            +1 Punkt pro gewonnenem Spiel (alle 6 Fun-Arena-Spiele zählen · keine Solo-/KI-Runden)
          </span>
        </div>
        <div className="flex items-center gap-2 text-amber-200/90 text-xs font-semibold">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Gegner-Sperre: Erst nach {data.cooldownGames} anderen Spielen wieder derselbe Gegner
            (Ausnahme: Teamspiele) · Tie-Breaker: Siegquote → Bull-Shootout
          </span>
        </div>
      </div>

      {/* Top 3 Podest-Karten */}
      <section className="max-w-[1600px] w-full mx-auto grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {podium.map((entry, idx) => {
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
          const borderStyle =
            idx === 0
              ? 'border-amber-400/80 bg-gradient-to-br from-amber-500/20 via-[#111926] to-[#0a1019] shadow-lg shadow-amber-500/10'
              : idx === 1
              ? 'border-slate-300/60 bg-gradient-to-br from-slate-400/15 via-[#111926] to-[#0a1019]'
              : 'border-orange-500/60 bg-gradient-to-br from-orange-500/15 via-[#111926] to-[#0a1019]';
          return (
            <div
              key={entry.name}
              className={`rounded-2xl border-2 p-4 sm:p-5 flex items-center justify-between gap-4 ${borderStyle}`}
            >
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-widest text-amber-300">
                  {medal} Platz {entry.rank} · Preisrang
                </div>
                <div className="text-xl sm:text-2xl font-black text-white truncate mt-1">
                  {entry.name}
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  {entry.gamesPlayed} Spiele · Quote {entry.winRate.toFixed(1)} %
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-3xl sm:text-4xl font-black text-amber-300 leading-none">
                  {entry.wins}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
                  {entry.wins === 1 ? 'Punkt' : 'Punkte'}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Hauptbereich: Gesamttabelle (11 Spieler) + Letzte Siege */}
      <div className="max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
        {/* Gesamttabelle */}
        <section className="lg:col-span-8 rounded-2xl bg-[#0d1520] border border-white/10 overflow-hidden shadow-2xl">
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
              Gesamttabelle · Alle 11 Teilnehmer
            </h2>
            <span className="text-xs text-slate-400 font-semibold">
              Sortiert nach Punkten &amp; Siegquote
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-black/25">
                  <th className="py-3 px-4">Platz</th>
                  <th className="py-3 px-4">Spieler</th>
                  <th className="py-3 px-4 text-center">Punkte (Siege)</th>
                  <th className="py-3 px-4 text-center">Spiele</th>
                  <th className="py-3 px-4 text-center">Quote</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Letzter Sieg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm sm:text-base">
                {data.leaderboard.map((row) => {
                  const isTop3 = row.rank <= 3;
                  return (
                    <tr
                      key={row.name}
                      className={
                        isTop3
                          ? 'bg-amber-500/[0.06] hover:bg-amber-500/10'
                          : 'hover:bg-white/[0.03]'
                      }
                    >
                      <td className="py-3 px-4 font-black">
                        <span
                          className={`inline-flex items-center justify-center w-8 h-8 rounded-lg text-sm ${
                            row.rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : row.rank === 2
                              ? 'bg-slate-300 text-slate-950'
                              : row.rank === 3
                              ? 'bg-orange-400 text-slate-950'
                              : 'bg-white/5 text-slate-300'
                          }`}
                        >
                          {row.rank}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-white">{row.name}</td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-lg sm:text-xl font-black text-emerald-400">
                          {row.wins}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center text-slate-300 font-semibold">
                        {row.gamesPlayed}
                      </td>
                      <td className="py-3 px-4 text-center text-slate-300 font-mono text-xs sm:text-sm">
                        {row.winRate.toFixed(1)} %
                      </td>
                      <td className="py-3 px-4 hidden sm:table-cell text-xs text-slate-400">
                        {row.lastWinGame || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live-Ticker */}
        <section className="lg:col-span-4 rounded-2xl bg-[#0d1520] border border-white/10 overflow-hidden shadow-2xl flex flex-col">
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
              Letzte gewertete Spiele
            </h2>
            <span className="text-xs text-slate-400">{data.recentMatches.length} Einträge</span>
          </div>

          <div className="p-4 space-y-2.5 flex-1 overflow-y-auto max-h-[600px]">
            {data.recentMatches.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-sm">
                Noch keine Spiele für die Weihnachtsfeier am 11.12. verbucht.
              </div>
            ) : (
              data.recentMatches.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl p-3 bg-white/[0.03] border border-white/10 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-emerald-400 uppercase">
                        🏆 {m.winners.join(' & ')}
                      </span>
                      {m.isTeamGame && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-bold uppercase">
                          Team
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-200 font-semibold">
                      {m.gameTitle}
                      {m.boardId ? ` · Board ${m.boardId}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Teilnehmer: {m.participants.join(', ')}
                    </div>
                    {m.summary && (
                      <div className="text-[11px] text-slate-400/90">{m.summary}</div>
                    )}
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMatch(m.id)}
                      disabled={deletingId === m.id}
                      title="Eintrag stornieren (Admin)"
                      className="p-2 rounded-lg bg-red-950/60 hover:bg-red-900/80 border border-red-500/40 text-red-300 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
