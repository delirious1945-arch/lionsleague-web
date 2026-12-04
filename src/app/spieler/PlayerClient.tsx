'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import PlayerAvatar from '@/components/PlayerAvatar';
import PlayerPulseAmpel from '@/components/PlayerPulseAmpel';
import type { DoublesMatchRow, PlayerSpecialItem } from '@/lib/data';
import { PlayerTrainingDoublesStats } from '@/lib/playerDoublesStats';
import { computePlayerPulse, getPlayerDoublesHistory } from '@/lib/playerKeyFacts';
import { Target } from 'lucide-react';

interface PlayerProfile {

  id: number;
  name: string;
  team: string;
}

interface MatchHistoryItem {
  id: number;
  match_date: string;
  opponent: string;
  legs_won: number;
  legs_lost: number;
  is_win: boolean;
  rating: number;
  avg_total: number;
  avg_9: number;
  avg_18: number;
  specials_count: number;
  scores_total: number;
  scores_80?: number;
  scores_100?: number;
  scores_140?: number;
  scores_180?: number;
  short_legs?: number;
  high_finish: number;
}

interface DoubleSpecialItem {
  id: number;
  match_date: string;
  special_type: string;
  partner_name: string;
  opponent_team: string;
  description: string;
}

export default function PlayerClient({
  players,
  matchesByPlayer,
  doublesMatches,
  doublesByPlayer,
  allSpecialsByPlayer,
  availableSeasons,
  selectedSeason,
  initialPlayerName,
  loggedInPlayerName,
  trainingDoublesStats,
}: {
  players: PlayerProfile[];
  matchesByPlayer: Record<string, MatchHistoryItem[]>;
  doublesMatches: DoublesMatchRow[];
  doublesByPlayer: Record<string, DoubleSpecialItem[]>;
  allSpecialsByPlayer?: Record<string, PlayerSpecialItem[]>;
  availableSeasons: string[];
  selectedSeason: string;
  initialPlayerName?: string;
  loggedInPlayerName?: string;
  trainingDoublesStats?: Record<string, PlayerTrainingDoublesStats>;
}) {
  const [teamFilter, setTeamFilter] = useState<'all' | 'A-Team' | 'B-Team'>('all');

  const filteredPlayers = players.filter((p) => {
    if (teamFilter === 'all') return p.team === 'A-Team' || p.team === 'B-Team';
    return p.team === teamFilter;
  });

  const normalizeName = (name: string) => name.normalize('NFC').trim().toLowerCase();

  const resolveTargetPlayerName = (target?: string): string => {
    for (const candidate of [target, initialPlayerName, loggedInPlayerName]) {
      if (!candidate) continue;
      const norm = normalizeName(candidate);
      const match = players.find((p) => normalizeName(p.name) === norm);
      if (match) return match.name;
    }
    return filteredPlayers.length > 0 ? filteredPlayers[0].name : players[0]?.name || '';
  };

  const [selectedPlayerName, setSelectedPlayerName] = useState<string>(() =>
    resolveTargetPlayerName(initialPlayerName)
  );

  useEffect(() => {
    const targetName = resolveTargetPlayerName(initialPlayerName);
    if (targetName) {
      const targetPlayer = players.find((p) => p.name === targetName);
      if (targetPlayer && teamFilter !== 'all' && targetPlayer.team !== teamFilter) {
        setTeamFilter('all');
      }
      setSelectedPlayerName(targetName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPlayerName]);

  const currentPlayer =
    players.find((p) => p.name === selectedPlayerName) ||
    filteredPlayers[0] ||
    players[0];

  const pMatches = useMemo(
    () => (currentPlayer ? matchesByPlayer[currentPlayer.name] || [] : []),
    [currentPlayer, matchesByPlayer]
  );
  const pDoubles = useMemo(
    () => (currentPlayer ? doublesByPlayer[currentPlayer.name] || [] : []),
    [currentPlayer, doublesByPlayer]
  );

  const pAllSpecials = useMemo(
    () =>
      currentPlayer && allSpecialsByPlayer
        ? allSpecialsByPlayer[currentPlayer.name.trim()] || []
        : [],
    [currentPlayer, allSpecialsByPlayer]
  );

  const specialCategoryCounts = useMemo(() => {
    let count180 = 0;
    let countHighScore = 0;
    let countHighFinish = 0;
    let countShortLeg = 0;
    for (const s of pAllSpecials) {
      if (s.category === '180') count180++;
      else if (s.category === 'high_score') countHighScore++;
      else if (s.category === 'high_finish') countHighFinish++;
      else if (s.category === 'short_leg') countShortLeg++;
    }
    return {
      total: pAllSpecials.length,
      bonusPoints: pAllSpecials.reduce((acc, s) => acc + s.bonus_points, 0),
      count180,
      countHighScore,
      countHighFinish,
      countShortLeg,
    };
  }, [pAllSpecials]);

  const pDoublesHistory = useMemo(
    () =>
      currentPlayer
        ? getPlayerDoublesHistory(currentPlayer.id, currentPlayer.name, doublesMatches)
        : [],
    [currentPlayer, doublesMatches]
  );

  const currentTrainingStats = useMemo(() => {
    if (!currentPlayer || !trainingDoublesStats) return null;
    return trainingDoublesStats[normalizeName(currentPlayer.name)] || null;
  }, [currentPlayer, trainingDoublesStats]);

  const pulse = useMemo(
    () =>
      computePlayerPulse({
        playerName: currentPlayer?.name || '',
        singleMatches: pMatches,
        doublesHistory: pDoublesHistory,
        doublesSpecialsCount: pDoubles.length,
        trainingStats: currentTrainingStats,
      }),
    [currentPlayer, pMatches, pDoublesHistory, pDoubles.length, currentTrainingStats]
  );

  // Berechnungen
  const matchCount = pMatches.length;
  const winsCount = pMatches.filter((m) => m.is_win).length;
  const singlesSpecials = pMatches.reduce((acc, m) => acc + m.specials_count, 0);
  const doublesSpecials = pDoubles.length;
  const doublesBonus = doublesSpecials * 0.5;

  const avgTotal =
    matchCount > 0
      ? pMatches.reduce((acc, m) => acc + m.avg_total, 0) / matchCount
      : 0;

  // Base rating mean + specials
  const avgBaseRating =
    matchCount > 0
      ? pMatches.reduce((acc, m) => acc + m.rating, 0) / matchCount
      : 0;
  const totalPoints = avgBaseRating + singlesSpecials * 0.5 + doublesBonus;

  const highestFinish = pMatches.reduce(
    (max, m) => (m.high_finish > max ? m.high_finish : max),
    0
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Title & Quick Player Selector */}
      <section className="r3-page-title !mb-2">
        <div>
          <span className="r3-pill r3-pill-cyan">
            SPIELER-COCKPIT · SAISON {selectedSeason}
          </span>
          <h1>Spieler-Profile</h1>
          <p>
            Performance, Form, Leistungs-Ampel sowie Einzel- und Doppel-Historie im Detail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="r3-tabs">
            {(['all', 'A-Team', 'B-Team'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTeamFilter(t);
                  const nextPlayers = players.filter((p) =>
                    t === 'all'
                      ? p.team === 'A-Team' || p.team === 'B-Team'
                      : p.team === t
                  );
                  if (nextPlayers.length > 0) {
                    const keepCurrent = nextPlayers.find(
                      (p) => normalizeName(p.name) === normalizeName(selectedPlayerName)
                    );
                    if (keepCurrent) {
                      setSelectedPlayerName(keepCurrent.name);
                    } else {
                      const keepLoggedIn = loggedInPlayerName
                        ? nextPlayers.find(
                            (p) => normalizeName(p.name) === normalizeName(loggedInPlayerName)
                          )
                        : undefined;
                      setSelectedPlayerName(keepLoggedIn ? keepLoggedIn.name : nextPlayers[0].name);
                    }
                  }
                }}
                className={`r3-tab-btn !py-1.5 !px-3 ${
                  teamFilter === t ? 'active' : ''
                }`}
              >
                {t === 'all' ? 'Alle' : t}
              </button>
            ))}
          </div>

          <select
            id="player-select"
            aria-label="Spieler wählen"
            value={selectedPlayerName}
            onChange={(e) => setSelectedPlayerName(e.target.value)}
            className="h-[38px] bg-[#0e1420] border border-[rgba(112,211,240,0.28)] text-[#eef6fc] font-bold text-xs sm:text-sm rounded-lg px-3.5 focus:outline-none focus:border-[#47d2f3] min-w-[210px] cursor-pointer"
          >
            {filteredPlayers.map((p) => (
              <option key={p.id} value={p.name} className="bg-[#0e1420] text-white">
                {p.name} ({p.team})
              </option>
            ))}
          </select>
        </div>
      </section>

      {currentPlayer && (
        <>
          {/* Player Hero Card */}
          <section className="r3-card p-6 flex flex-col md:flex-row items-center gap-6">
            <div className="shrink-0">
              <PlayerAvatar
                name={currentPlayer.name}
                size={96}
                borderColor={currentPlayer.team === 'A-Team' ? '#47d2f3' : '#f5b74f'}
                className="shadow-[0_0_24px_rgba(71,210,243,0.2)]"
              />
            </div>

            <div className="text-center md:text-left flex-1 min-w-0">
              <span
                className={`r3-pill ${
                  currentPlayer.team === 'A-Team' ? 'r3-pill-cyan' : 'r3-pill-gold'
                }`}
              >
                {currentPlayer.team === 'A-Team'
                  ? 'A-TEAM · 2. KREISKLASSE STAFFEL 07'
                  : 'B-TEAM · 2. KREISKLASSE STAFFEL 11'}
              </span>
              <h2 className="r3-font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-2">
                {currentPlayer.name}
              </h2>
              <p className="text-[#8794a7] text-xs sm:text-sm mt-0.5">
                Aktive Saison {selectedSeason} · SC Weyhausen von 1921 e.V.
              </p>
              {currentTrainingStats && currentTrainingStats.hasTrainingData && (
                <div className="mt-3 flex flex-wrap items-center justify-center md:justify-start gap-2">
                  <span className="r3-pill r3-pill-gold !normal-case !tracking-normal !text-xs !py-1.5 !px-3">
                    <Target className="w-3.5 h-3.5 text-[#f5b74f]" />
                    <span>
                      Empirische Doppelquote:{' '}
                      <strong className="text-white">
                        {currentTrainingStats.totalDoubleQuote.toFixed(1)}%
                      </strong>{' '}
                      ({currentTrainingStats.totalDoubleHits}/{currentTrainingStats.totalDoubleDarts} Darts)
                    </span>
                  </span>
                </div>
              )}
            </div>

            <div className="shrink-0 w-full md:w-auto">
              <Link
                href={`/analytics?player=${encodeURIComponent(currentPlayer.name)}`}
                className="r3-btn-primary w-full md:w-auto"
              >
                <span>DAE Tiefen-Diagnostik</span>
                <span>→</span>
              </Link>
            </div>
          </section>

          {/* 3-Säulen-Ampel & 6 Key Facts */}
          <PlayerPulseAmpel
            playerName={currentPlayer.name}
            columns={pulse.columns}
          />

          {/* 6 kompakte Saison-KPIs */}
          <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            {/* 1. Gesamt-Punkte */}
            <div className="r3-metric-card r3-metric-accent">
              <span className="r3-eyebrow">GESAMT-PUNKTE</span>
              <strong className="block r3-font-display text-2xl font-extrabold text-[#47d2f3] mt-3 mb-1 leading-none">
                {totalPoints > 0 ? totalPoints.toFixed(2) : '0.00'}
              </strong>
              <small className="block text-[11px] text-[#8794a7]">
                {doublesBonus > 0 ? `+${doublesBonus.toFixed(1)} Doppel-Bonus` : 'Saisonwertung'}
              </small>
            </div>

            {/* 2. Einzel-Average */}
            <div className="r3-metric-card">
              <span className="r3-eyebrow">EINZEL-AVG</span>
              <strong className="block r3-font-display text-2xl font-extrabold text-white mt-3 mb-1 leading-none">
                {avgTotal > 0 ? avgTotal.toFixed(1) : '—'}
              </strong>
              <small className="block text-[11px] text-[#8794a7]">3-Dart Schnitt</small>
            </div>

            {/* 3. Einzel-Bilanz */}
            <div className="r3-metric-card">
              <span className="r3-eyebrow">EINZEL-BILANZ</span>
              <strong className="block r3-font-display text-2xl font-extrabold text-[#4fd39a] mt-3 mb-1 leading-none">
                {winsCount} : {Math.max(0, matchCount - winsCount)}
              </strong>
              <small className="block text-[11px] text-[#8794a7]">
                {matchCount > 0
                  ? `${Math.round((winsCount / matchCount) * 100)} % Siegquote (${matchCount} Sp.)`
                  : '0 % Siegquote'}
              </small>
            </div>

            {/* 4. Doppel-Werfer-Avg / Bilanz */}
            <div className="r3-metric-card">
              <span className="r3-eyebrow">DOPPEL-AVG</span>
              <strong className="block r3-font-display text-2xl font-extrabold text-[#f5b74f] mt-3 mb-1 leading-none">
                {pulse.doublesSummary.myAvg !== null
                  ? pulse.doublesSummary.myAvg.toFixed(1)
                  : pulse.doublesSummary.games > 0
                  ? `${pulse.doublesSummary.wins}/${pulse.doublesSummary.games}`
                  : '—'}
              </strong>
              <small className="block text-[11px] text-[#8794a7]">
                {pulse.doublesSummary.myAvg !== null
                  ? `Werfer-Ø · ${pulse.doublesSummary.wins}/${pulse.doublesSummary.games} Siege`
                  : pulse.doublesSummary.games > 0
                  ? `Paar-Ø ${pulse.doublesSummary.pairAvg.toFixed(1)}`
                  : 'Kein Doppel'}
              </small>
            </div>

            {/* 5. Höchstes Finish */}
            <div className="r3-metric-card">
              <span className="r3-eyebrow">HIGH FINISH</span>
              <strong className="block r3-font-display text-2xl font-extrabold text-white mt-3 mb-1 leading-none">
                {highestFinish > 0 ? highestFinish : '—'}
              </strong>
              <small className="block text-[11px] text-[#8794a7]">Saisonbestwert</small>
            </div>

            {/* 6. Specials Gesamt */}
            <div className="r3-metric-card">
              <span className="r3-eyebrow">SPECIALS</span>
              <strong className="block r3-font-display text-2xl font-extrabold text-[#47d2f3] mt-3 mb-1 leading-none">
                {singlesSpecials + doublesSpecials}
              </strong>
              <small className="block text-[11px] text-[#8794a7]">
                {singlesSpecials} Einzel · {doublesSpecials} Doppel
              </small>
            </div>
          </section>

          {/* Einzel-Matches Historie Table */}
          <section className="r3-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="r3-eyebrow">LETZTE SPIELE</span>
                <h3 className="r3-font-display text-lg font-extrabold text-white mt-1">
                  Einzel-Matches Historie
                </h3>
              </div>
              <span className="r3-pill r3-pill-muted">{pMatches.length} Spiele</span>
            </div>

            {pMatches.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-black/20 p-8 text-center text-[#8794a7] text-sm">
                Für diesen Spieler liegen aktuell noch keine absolvierten Einzel-Matches vor.
              </div>
            ) : (
              <div className="r3-table-wrap">
                <table className="r3-table min-w-[680px]">
                  <thead>
                    <tr>
                      <th>DATUM</th>
                      <th>GEGNER</th>
                      <th className="text-center">ERGEBNIS</th>
                      <th className="text-right">PUNKTE</th>
                      <th className="text-right">GESAMT AVG</th>
                      <th className="text-right">9D AVG</th>
                      <th className="text-right">18D AVG</th>
                      <th className="text-center">SPECIALS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pMatches.map((m) => (
                      <tr key={m.id}>
                        <td className="font-medium text-[#b8c6d6] whitespace-nowrap">
                          {m.match_date}
                        </td>
                        <td className="font-bold text-white whitespace-nowrap">
                          {m.opponent}
                        </td>
                        <td className="text-center whitespace-nowrap">
                          <span
                            className={`r3-pill ${
                              m.is_win ? 'r3-pill-green' : 'r3-pill-red'
                            }`}
                          >
                            {m.legs_won}:{m.legs_lost} {m.is_win ? 'Sieg' : 'Ndlg'}
                          </span>
                        </td>
                        <td className="text-right r3-font-display font-extrabold text-[#47d2f3] whitespace-nowrap">
                          {m.rating.toFixed(2)}
                        </td>
                        <td className="text-right font-mono font-bold text-[#e2ecf5] whitespace-nowrap">
                          {m.avg_total.toFixed(1)}
                        </td>
                        <td className="text-right font-mono text-[#94a3b8] whitespace-nowrap">
                          {m.avg_9.toFixed(1)}
                        </td>
                        <td className="text-right font-mono text-[#94a3b8] whitespace-nowrap">
                          {m.avg_18.toFixed(1)}
                        </td>
                        <td className="text-center whitespace-nowrap">
                          {m.specials_count > 0 ? (
                            <span className="r3-pill r3-pill-gold">
                              ⭐ {m.specials_count}
                            </span>
                          ) : (
                            <span className="text-[#56667c]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Doppel-Matches Historie & 100%-Werfer-Auswertung */}
          <section className="r3-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="r3-eyebrow">TEAMWORK &amp; WERFER-TRACKING</span>
                <h3 className="r3-font-display text-lg font-extrabold text-white mt-1">
                  Doppel-Matches Historie &amp; Einzelwerfer-Daten
                </h3>
              </div>
              <span className="r3-pill r3-pill-muted self-start sm:self-auto">
                Fließt nicht ins Einzel-Ranking ein
              </span>
            </div>

            {pDoublesHistory.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-black/20 p-6 text-center text-[#8794a7] text-sm">
                Für diesen Spieler liegen in dieser Saison noch keine Doppel-Ligapartien vor.
              </div>
            ) : (
              <div className="r3-table-wrap">
                <table className="r3-table min-w-[760px]">
                  <thead>
                    <tr>
                      <th>DATUM</th>
                      <th>PARTNER</th>
                      <th>GEGNER</th>
                      <th className="text-center">ERGEBNIS</th>
                      <th className="text-right">PAAR-AVG</th>
                      <th className="text-right">MEIN WERFER-AVG</th>
                      <th className="text-right">FIRST-9 / DARTS</th>
                      <th className="text-center">SCORES &amp; CHECKS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pDoublesHistory.map((d) => (
                      <tr key={d.id}>
                        <td className="font-medium text-[#b8c6d6] whitespace-nowrap">
                          {d.match_date}
                        </td>
                        <td className="font-semibold text-[#47d2f3] whitespace-nowrap">
                          {d.partner_name}
                        </td>
                        <td className="text-white font-medium whitespace-nowrap">
                          {d.opponent}
                        </td>
                        <td className="text-center whitespace-nowrap">
                          <span
                            className={`r3-pill ${
                              d.is_win ? 'r3-pill-green' : 'r3-pill-red'
                            }`}
                          >
                            {d.legs_won}:{d.legs_lost} {d.is_win ? 'Sieg' : 'Ndlg'}
                          </span>
                        </td>
                        <td className="text-right font-mono text-[#94a3b8] whitespace-nowrap">
                          {d.pair_avg.toFixed(1)}
                        </td>
                        <td className="text-right whitespace-nowrap">
                          {d.has_individual_stats && d.my_avg !== null ? (
                            <span className="r3-pill r3-pill-cyan !text-xs">
                              {d.my_avg.toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#66768c] italic">Alt-Softw.</span>
                          )}
                        </td>
                        <td className="text-right text-[#cbd5e1] whitespace-nowrap font-mono text-xs">
                          {d.has_individual_stats ? (
                            <span>
                              {d.my_first9_avg ? d.my_first9_avg.toFixed(1) : '—'}
                              <span className="text-[#66768c]"> / {d.my_darts ?? '—'}D</span>
                            </span>
                          ) : (
                            <span className="text-[#56667c]">—</span>
                          )}
                        </td>
                        <td className="text-center whitespace-nowrap">
                          {d.has_individual_stats ? (
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                              {d.my_checkouts > 0 && (
                                <span className="r3-pill r3-pill-green">
                                  ✓ {d.my_checkouts}× Check
                                </span>
                              )}
                              {d.my_scores_180 > 0 && (
                                <span className="r3-pill r3-pill-gold">
                                  180×{d.my_scores_180}
                                </span>
                              )}
                              {d.my_scores_140 > 0 && (
                                <span className="r3-pill r3-pill-cyan">
                                  140+×{d.my_scores_140}
                                </span>
                              )}
                              {d.my_scores_100 > 0 && (
                                <span className="r3-pill r3-pill-muted">
                                  100+×{d.my_scores_100}
                                </span>
                              )}
                              {d.my_checkouts === 0 &&
                                d.my_scores_180 === 0 &&
                                d.my_scores_140 === 0 &&
                                d.my_scores_100 === 0 && (
                                  <span className="text-[#56667c]">—</span>
                                )}
                            </div>
                          ) : (
                            <span className="text-[#56667c]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Alle geworfenen Saison-Specials (Einzel & Doppel) */}
          <section className="r3-card p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <span className="r3-eyebrow">HIGHLIGHTS &amp; BONUS-PUNKTE</span>
                <h3 className="r3-font-display text-lg font-extrabold text-white mt-1">
                  Alle geworfenen Saison-Specials (Einzel &amp; Doppel)
                </h3>
                <p className="text-xs text-[#8794a7] mt-0.5">
                  Lückenlose Übersicht aller offiziellen High Scores, 180er, Short Games (≤ 18 Darts) und High Finishes (101+).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="r3-pill r3-pill-gold">
                  Gesamt: {specialCategoryCounts.total} ({specialCategoryCounts.bonusPoints > 0 ? `+${specialCategoryCounts.bonusPoints.toFixed(1).replace('.', ',')}` : '0,0'} Pkt)
                </span>
                <span className="r3-pill r3-pill-muted">180er: {specialCategoryCounts.count180}</span>
                <span className="r3-pill r3-pill-muted">141–177: {specialCategoryCounts.countHighScore}</span>
                <span className="r3-pill r3-pill-muted">HF: {specialCategoryCounts.countHighFinish}</span>
                <span className="r3-pill r3-pill-muted">SG: {specialCategoryCounts.countShortLeg}</span>
              </div>
            </div>

            {pAllSpecials.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-black/20 p-6 text-center text-[#8794a7] text-sm">
                Für diesen Spieler liegen in der Saison {selectedSeason} noch keine geworfenen Specials vor.
              </div>
            ) : (
              <div className="r3-table-wrap">
                <table className="r3-table min-w-[660px]">
                  <thead>
                    <tr>
                      <th>DATUM</th>
                      <th>MODUS</th>
                      <th>SPECIAL-KATEGORIE</th>
                      <th>EXAKTER WERT / LEG</th>
                      <th>GEGNER</th>
                      <th className="text-right">BONUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pAllSpecials.map((s) => (
                      <tr key={s.id}>
                        <td className="text-[#b8c6d6] font-medium whitespace-nowrap">
                          {s.formatted_date}
                        </td>
                        <td className="whitespace-nowrap">
                          {s.mode === 'Einzel' ? (
                            <span className="r3-pill r3-pill-cyan">Einzel</span>
                          ) : (
                            <span className="r3-pill r3-pill-gold">
                              Doppel · {s.partner_name}
                            </span>
                          )}
                        </td>
                        <td className="font-bold text-[#f5b74f] whitespace-nowrap">
                          {s.badge_label}
                        </td>
                        <td className="whitespace-nowrap">
                          <span className="r3-pill r3-pill-muted !text-white font-mono">
                            {s.value_label}
                          </span>
                        </td>
                        <td className="text-[#cbd5e1] whitespace-nowrap">
                          {s.opponent}
                        </td>
                        <td className="text-right r3-font-display font-extrabold text-[#4fd39a] whitespace-nowrap">
                          +{s.bonus_points.toFixed(1).replace('.', ',')} Pkt
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
