'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import PlayerAvatar from '@/components/PlayerAvatar';

interface PlayerCardInfo {
  id: number;
  name: string;
  team: string;
  matches: number;
  rating: number;
  avgTotal: number;
  wins: number;
  legsWon: number;
  legsLost: number;
}

export default function TeamsClient({
  aTeamPlayers,
  bTeamPlayers,
  selectedSeason,
  availableSeasons,
}: {
  aTeamPlayers: PlayerCardInfo[];
  bTeamPlayers: PlayerCardInfo[];
  selectedSeason: string;
  availableSeasons: string[];
}) {
  const [activeTab, setActiveTab] = useState<'A-Team' | 'B-Team'>('A-Team');

  const currentPlayers = activeTab === 'A-Team' ? aTeamPlayers : bTeamPlayers;
  const isATeam = activeTab === 'A-Team';
  const accentColor = isATeam ? '#47d2f3' : '#f5b74f';
  const badgeText = isATeam
    ? '2. Kreisklasse Staffel 07'
    : '2. Kreisklasse Staffel 11';

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Title */}
      <section className="r3-page-title !mb-2">
        <div>
          <span className="r3-pill r3-pill-cyan">
            MANNSCHAFTEN · SAISON {selectedSeason}
          </span>
          <h1>Team-Kader &amp; Übersicht</h1>
          <p>
            Unsere Mannschaftsaufstellung im SC Weyhausen von 1921 e.V. ({availableSeasons.length > 0 ? selectedSeason : ''})
          </p>
        </div>

        <div className="r3-tabs">
          <button
            type="button"
            onClick={() => setActiveTab('A-Team')}
            className={`r3-tab-btn ${activeTab === 'A-Team' ? 'active' : ''}`}
          >
            <span>🦁</span> A-Team ({aTeamPlayers.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('B-Team')}
            className={`r3-tab-btn ${activeTab === 'B-Team' ? 'active-gold' : ''}`}
          >
            <span>🐯</span> B-Team ({bTeamPlayers.length})
          </button>
        </div>
      </section>

      {/* Subheader */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="r3-font-display text-xl font-extrabold text-white">
            {isATeam ? '🦁' : '🐯'} {activeTab}
          </h2>
          <span className={`r3-pill ${isATeam ? 'r3-pill-cyan' : 'r3-pill-gold'}`}>
            {badgeText}
          </span>
        </div>
        <span className="text-xs text-[#8794a7]">
          Klicke auf einen Spieler für den vollständigen Steckbrief
        </span>
      </div>

      {/* Players Grid */}
      {currentPlayers.length === 0 ? (
        <div className="r3-card p-12 text-center text-[#8794a7] text-sm">
          Noch keine Spieler für dieses Team zugewiesen.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {currentPlayers.map((player) => (
            <Link
              key={player.id}
              href={`/spieler?player=${encodeURIComponent(player.name)}&season=${encodeURIComponent(selectedSeason)}`}
              className="r3-card p-5 text-center flex flex-col items-center group hover:-translate-y-0.5 transition-all no-underline"
            >
              <div className="mb-3.5">
                <PlayerAvatar
                  name={player.name}
                  size={84}
                  borderColor={accentColor}
                  className="group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              <h3 className="r3-font-display text-base font-extrabold text-white group-hover:text-[#47d2f3] transition-colors">
                {player.name}
              </h3>
              <span
                className={`r3-pill mt-1.5 mb-4 ${
                  isATeam ? 'r3-pill-cyan' : 'r3-pill-gold'
                }`}
              >
                {player.team}
              </span>

              <div className="w-full grid grid-cols-3 gap-2 pt-3 border-t border-[rgba(164,187,215,0.1)] text-center">
                <div className="bg-black/20 rounded-lg p-2 border border-white/5">
                  <div className="text-[10px] text-[#7c8ca2] font-bold uppercase">
                    Spiele
                  </div>
                  <div className="r3-font-display text-sm font-extrabold text-white mt-0.5">
                    {player.matches}
                  </div>
                </div>

                <div className="bg-black/20 rounded-lg p-2 border border-white/5">
                  <div className="text-[10px] text-[#7c8ca2] font-bold uppercase">
                    Punkte
                  </div>
                  <div
                    className="r3-font-display text-sm font-extrabold mt-0.5"
                    style={{ color: accentColor }}
                  >
                    {player.rating > 0 ? player.rating.toFixed(2) : '0.00'}
                  </div>
                </div>

                <div className="bg-black/20 rounded-lg p-2 border border-white/5">
                  <div className="text-[10px] text-[#7c8ca2] font-bold uppercase">
                    Avg.
                  </div>
                  <div className="r3-font-display text-sm font-extrabold text-white mt-0.5">
                    {player.avgTotal > 0 ? player.avgTotal.toFixed(1) : '—'}
                  </div>
                </div>
              </div>

              <div className="w-full flex justify-between items-center text-xs text-[#8794a7] mt-3 pt-2.5 border-t border-[rgba(164,187,215,0.08)] px-1">
                <span>
                  Siege:{' '}
                  <strong className="text-[#4fd39a] font-bold">
                    {player.wins}
                  </strong>
                </span>
                <span>
                  Legs:{' '}
                  <strong className="text-[#dce6f0] font-semibold">
                    {player.legsWon}:{player.legsLost}
                  </strong>
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
