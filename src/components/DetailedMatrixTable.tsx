'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import PlayerAvatar from './PlayerAvatar';
import { LeaderboardEntry } from '@/lib/data';

interface DetailedMatrixTableProps {
  leaderboard: LeaderboardEntry[];
}

type SortField =
  | 'rank'
  | 'player_name'
  | 'match_count'
  | 'pts_win_w'
  | 'pts_avg_w'
  | 'pts_9_18_w'
  | 'pts_scores_w'
  | 'total_specials_bonus'
  | 'final_rating';

export default function DetailedMatrixTable({
  leaderboard,
}: DetailedMatrixTableProps) {
  const [sortField, setSortField] = useState<SortField>('final_rating');
  const [sortAsc, setSortAsc] = useState(false);
  const [filterTeam, setFilterTeam] = useState('ALL');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'player_name' || field === 'rank');
    }
  };

  const filtered = leaderboard.filter((p) => {
    if (filterTeam === 'ALL') return true;
    return p.team === filterTeam;
  });

  const sorted = [...filtered].sort((a, b) => {
    let res = 0;
    if (sortField === 'rank') res = a.rank - b.rank;
    else if (sortField === 'player_name')
      res = a.player_name.localeCompare(b.player_name);
    else if (sortField === 'match_count') res = a.match_count - b.match_count;
    else if (sortField === 'pts_win_w') res = a.pts_win_w - b.pts_win_w;
    else if (sortField === 'pts_avg_w') res = a.pts_avg_w - b.pts_avg_w;
    else if (sortField === 'pts_9_18_w') res = a.pts_9_18_w - b.pts_9_18_w;
    else if (sortField === 'pts_scores_w') res = a.pts_scores_w - b.pts_scores_w;
    else if (sortField === 'total_specials_bonus')
      res = a.total_specials_bonus - b.total_specials_bonus;
    else if (sortField === 'final_rating')
      res = a.final_rating - b.final_rating;
    return sortAsc ? res : -res;
  });

  const sortIndicator = (field: SortField) => {
    if (sortField !== field) return null;
    return <span className="ml-1 text-[#47d2f3]">{sortAsc ? '↑' : '↓'}</span>;
  };

  return (
    <section className="r3-card p-5" id="rangliste">
      {/* Header & Team-Filter */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-5">
        <div>
          <span className="r3-eyebrow">DETAILAUSWERTUNG · FORMEL &amp; SPECIALS</span>
          <h2 className="r3-font-display text-lg font-extrabold text-white tracking-tight mt-1">
            Spieler-Matrix
          </h2>
        </div>

        <div className="r3-tabs">
          {[
            { id: 'ALL', label: 'Alle Teams' },
            { id: 'A-Team', label: 'A-Team' },
            { id: 'B-Team', label: 'B-Team' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterTeam(t.id)}
              className={`r3-tab-btn !py-1.5 !px-3 ${
                filterTeam === t.id ? 'active' : ''
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabelle */}
      <div className="r3-table-wrap">
        <table className="r3-table min-w-[760px]">
          <thead>
            <tr className="select-none">
              <th
                onClick={() => handleSort('rank')}
                className="cursor-pointer hover:text-white w-14"
              >
                RANG{sortIndicator('rank')}
              </th>
              <th
                onClick={() => handleSort('player_name')}
                className="cursor-pointer hover:text-white"
              >
                SPIELER{sortIndicator('player_name')}
              </th>
              <th
                onClick={() => handleSort('match_count')}
                className="text-center cursor-pointer hover:text-white"
              >
                SPIELE{sortIndicator('match_count')}
              </th>
              <th
                onClick={() => handleSort('pts_win_w')}
                className="text-right cursor-pointer hover:text-white"
              >
                SIEG (50%){sortIndicator('pts_win_w')}
              </th>
              <th
                onClick={() => handleSort('pts_avg_w')}
                className="text-right cursor-pointer hover:text-white"
              >
                AVG (20%){sortIndicator('pts_avg_w')}
              </th>
              <th
                onClick={() => handleSort('pts_9_18_w')}
                className="text-right cursor-pointer hover:text-white"
              >
                9/18D (15%){sortIndicator('pts_9_18_w')}
              </th>
              <th
                onClick={() => handleSort('pts_scores_w')}
                className="text-right cursor-pointer hover:text-white"
              >
                SCORES (15%){sortIndicator('pts_scores_w')}
              </th>
              <th
                onClick={() => handleSort('total_specials_bonus')}
                className="text-right cursor-pointer !text-[#4fd39a]"
              >
                SPECIALS{sortIndicator('total_specials_bonus')}
              </th>
              <th
                onClick={() => handleSort('final_rating')}
                className="text-right cursor-pointer !text-[#47d2f3]"
              >
                RATING{sortIndicator('final_rating')}
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => {
              const specStr =
                p.total_specials_bonus > 0
                  ? `+${p.total_specials_bonus.toFixed(2)}`
                  : '—';
              const rankTone =
                p.rank === 1
                  ? 'r3-rank-1'
                  : p.rank === 2
                  ? 'r3-rank-2'
                  : p.rank === 3
                  ? 'r3-rank-3'
                  : '';

              return (
                <tr key={p.player_name}>
                  <td>
                    <span className={`r3-rank-badge ${rankTone}`}>
                      {String(p.rank).padStart(2, '0')}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/spieler?player=${encodeURIComponent(p.player_name)}`}
                      className="flex items-center gap-3 group"
                    >
                      <PlayerAvatar
                        name={p.player_name}
                        size={32}
                        borderColor={
                          p.rank === 1
                            ? '#47d2f3'
                            : p.rank === 3
                            ? '#f5b74f'
                            : '#334155'
                        }
                      />
                      <div>
                        <strong className="block text-[13px] font-bold text-[#eef4fa] group-hover:text-[#47d2f3] transition-colors">
                          {p.player_name}
                        </strong>
                        <small className="block text-[10px] font-semibold uppercase tracking-wider text-[#6e7d92]">
                          {p.team}
                        </small>
                      </div>
                    </Link>
                  </td>
                  <td className="text-center font-semibold text-[#cbd5e1]">
                    {p.match_count}
                  </td>
                  <td className="text-right font-mono font-semibold text-[#cbd5e1]">
                    {p.pts_win_w.toFixed(2)}
                  </td>
                  <td className="text-right font-mono font-semibold text-[#cbd5e1]">
                    {p.pts_avg_w.toFixed(2)}
                  </td>
                  <td className="text-right font-mono font-semibold text-[#cbd5e1]">
                    {p.pts_9_18_w.toFixed(2)}
                  </td>
                  <td className="text-right font-mono font-semibold text-[#cbd5e1]">
                    {p.pts_scores_w.toFixed(2)}
                  </td>
                  <td className="text-right font-mono font-bold text-[#4fd39a]">
                    {specStr}
                  </td>
                  <td className="text-right r3-font-display font-extrabold text-[#47d2f3] text-[15px]">
                    {p.final_rating.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Fußzeile mit offizieller Formel-Erklärung */}
      <div className="mt-4 pt-3.5 border-t border-[rgba(164,187,215,0.1)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#8794a7]">
        <div>
          <span className="font-bold text-[#cbd5e1]">Formel: </span>
          <span>
            Gesamt = Sieg (50%) + Avg (20%) + 9/18D (15%) + Scores (15%) + Specials
          </span>
        </div>
        <div>
          Max. Basiswertung pro Spiel:{' '}
          <span className="font-bold text-[#eef4fa]">6,45 Pkt</span> (+ Specials)
        </div>
      </div>
    </section>
  );
}
