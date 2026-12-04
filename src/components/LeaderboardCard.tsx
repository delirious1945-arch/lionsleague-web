'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import PlayerAvatar from './PlayerAvatar';
import { LeaderboardEntry } from '@/lib/data';
import { getShortName } from '@/lib/scoring';
import { Search } from 'lucide-react';

interface LeaderboardCardProps {
  leaderboard: LeaderboardEntry[];
}

export default function LeaderboardCard({ leaderboard }: LeaderboardCardProps) {
  const [search, setSearch] = useState('');

  const filtered = leaderboard.filter((p) =>
    p.player_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="r3-card p-5 flex flex-col h-full min-h-[500px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <span className="r3-eyebrow">GESAMTWERTUNG</span>
          <h2 className="r3-font-display text-lg font-extrabold text-white tracking-tight mt-1">
            Leaderboard
          </h2>
        </div>
        <span className="r3-pill r3-pill-green">LIVE</span>
      </div>

      {/* Quick Search */}
      <label className="r3-search-input mb-3">
        <Search className="w-3.5 h-3.5 shrink-0" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Spieler suchen..."
        />
      </label>

      {/* Player List */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-0.5 max-h-[420px]">
        {filtered.map((player) => {
          const rankTone =
            player.rank === 1
              ? 'r3-rank-1'
              : player.rank === 2
              ? 'r3-rank-2'
              : player.rank === 3
              ? 'r3-rank-3'
              : '';

          return (
            <Link
              key={player.player_name}
              href={`/spieler?player=${encodeURIComponent(player.player_name)}`}
              className="grid grid-cols-[28px_32px_1fr_auto] items-center gap-2.5 py-2.5 px-2 rounded-lg border-b border-[rgba(164,187,215,0.07)] last:border-b-0 hover:bg-[rgba(71,210,243,0.06)] transition-colors group"
            >
              {/* Rank Badge */}
              <span className={`r3-rank-badge ${rankTone}`}>
                {String(player.rank).padStart(2, '0')}
              </span>

              {/* Avatar */}
              <div className="group-hover:scale-105 transition-transform">
                <PlayerAvatar
                  name={player.player_name}
                  size={30}
                  borderColor={
                    player.rank === 1
                      ? '#47d2f3'
                      : player.rank === 3
                      ? '#f5b74f'
                      : '#475569'
                  }
                />
              </div>

              {/* Name & Meta */}
              <div className="min-w-0">
                <strong
                  className="block text-xs font-bold text-[#eef4fa] group-hover:text-[#47d2f3] transition-colors truncate"
                  title={player.player_name}
                >
                  {getShortName(player.player_name)}
                </strong>
                <small className="block text-[10px] font-semibold uppercase tracking-wider text-[#6e7d92] mt-0.5 truncate">
                  {player.team} · {player.match_count}{' '}
                  {player.match_count === 1 ? 'SPIEL' : 'SPIELE'}
                </small>
              </div>

              {/* Points */}
              <div className="text-right shrink-0">
                <strong className="block r3-font-display text-sm font-extrabold text-[#47d2f3] leading-none">
                  {Number(player.final_rating).toFixed(2)}
                </strong>
                <small className="block text-[9px] font-bold uppercase tracking-wider text-[#627288] mt-1">
                  PUNKTE
                </small>
              </div>
            </Link>
          );
        })}

        {filtered.length === 0 && (
          <div className="text-center py-10 text-[#8794a7] text-xs">
            Kein Spieler gefunden
          </div>
        )}
      </div>

      <div className="pt-3 mt-3 border-t border-[rgba(164,187,215,0.1)] text-center text-[11px] font-medium text-[#708096]">
        Detaillierte Punkteaufschlüsselung in der Spieler-Matrix unten
      </div>
    </section>
  );
}
