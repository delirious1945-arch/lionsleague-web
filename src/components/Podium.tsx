import React from 'react';
import Link from 'next/link';
import PlayerAvatar from './PlayerAvatar';
import { LeaderboardEntry } from '@/lib/data';
import { getShortName } from '@/lib/scoring';
import { ChevronRight } from 'lucide-react';

interface PodiumProps {
  topMonth: LeaderboardEntry[];
}

export default function Podium({ topMonth }: PodiumProps) {
  const p1 = topMonth[0] || { player_name: 'Offen', final_rating: 0, team: '-' };
  const p2 = topMonth[1] || { player_name: 'Offen', final_rating: 0, team: '-' };
  const p3 = topMonth[2] || { player_name: 'Offen', final_rating: 0, team: '-' };

  return (
    <section className="r3-card p-5 flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <span className="r3-eyebrow">TOP PERFORMER · MONATSWERTUNG</span>
          <h2 className="r3-font-display text-lg font-extrabold text-white tracking-tight mt-1">
            Podium
          </h2>
        </div>
        <Link
          href="/spieler"
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#78a6b8] hover:text-[#47d2f3] transition-colors"
        >
          <span>Alle ansehen</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 3-Stufen-Podest */}
      <div className="grid grid-cols-3 gap-2.5 items-end pt-3 border-b border-[rgba(164,187,215,0.12)]">
        {/* 2. Platz */}
        <Link
          href={`/spieler?player=${encodeURIComponent(p2.player_name)}`}
          className="flex flex-col items-center text-center group cursor-pointer"
        >
          <div className="relative mb-2">
            <PlayerAvatar
              name={p2.player_name}
              size={58}
              borderColor="#cbd5e1"
              className="group-hover:scale-105 transition-transform"
            />
            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full grid place-items-center text-[10px] font-extrabold bg-[#1c2636] text-[#d6e0ec] border border-[#cbd5e1]/40 r3-font-display">
              2
            </span>
          </div>
          <strong
            className="text-xs font-bold text-white group-hover:text-[#47d2f3] truncate w-full transition-colors"
            title={p2.player_name}
          >
            {getShortName(p2.player_name)}
          </strong>
          <span className="text-[10px] font-semibold text-[#8794a7] mb-2.5">
            {Number(p2.final_rating).toFixed(2)} PTS
          </span>
          <div className="w-full h-14 rounded-t-lg border border-b-0 border-[rgba(164,187,215,0.18)] bg-gradient-to-b from-[rgba(67,156,184,0.15)] to-[rgba(67,156,184,0.02)] flex items-center justify-center">
            <span className="r3-font-display text-xs font-extrabold text-[#9cb0c5]">
              02
            </span>
          </div>
        </Link>

        {/* 1. Platz */}
        <Link
          href={`/spieler?player=${encodeURIComponent(p1.player_name)}`}
          className="flex flex-col items-center text-center group cursor-pointer"
        >
          <div className="r3-font-display text-[10px] font-extrabold tracking-[1.4px] text-[#47d2f3] mb-1.5">
            👑 01
          </div>
          <div className="relative mb-2">
            <PlayerAvatar
              name={p1.player_name}
              size={70}
              borderColor="#47d2f3"
              className="group-hover:scale-105 transition-transform shadow-[0_0_24px_rgba(71,210,243,0.28)]"
            />
          </div>
          <strong
            className="text-[13px] font-extrabold text-white group-hover:text-[#47d2f3] truncate w-full transition-colors"
            title={p1.player_name}
          >
            {getShortName(p1.player_name)}
          </strong>
          <span className="text-[11px] font-bold text-[#47d2f3] mb-2.5">
            {Number(p1.final_rating).toFixed(2)} PTS
          </span>
          <div className="w-full h-20 rounded-t-lg border border-b-0 border-[rgba(112,211,240,0.34)] bg-gradient-to-b from-[rgba(71,210,243,0.25)] to-[rgba(67,156,184,0.04)] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]">
            <span className="r3-font-display text-sm font-extrabold text-[#47d2f3]">
              01
            </span>
          </div>
        </Link>

        {/* 3. Platz */}
        <Link
          href={`/spieler?player=${encodeURIComponent(p3.player_name)}`}
          className="flex flex-col items-center text-center group cursor-pointer"
        >
          <div className="relative mb-2">
            <PlayerAvatar
              name={p3.player_name}
              size={58}
              borderColor="#f5b74f"
              className="group-hover:scale-105 transition-transform"
            />
            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full grid place-items-center text-[10px] font-extrabold bg-[#2c2210] text-[#f5b74f] border border-[#f5b74f]/40 r3-font-display">
              3
            </span>
          </div>
          <strong
            className="text-xs font-bold text-white group-hover:text-[#f5b74f] truncate w-full transition-colors"
            title={p3.player_name}
          >
            {getShortName(p3.player_name)}
          </strong>
          <span className="text-[10px] font-semibold text-[#8794a7] mb-2.5">
            {Number(p3.final_rating).toFixed(2)} PTS
          </span>
          <div className="w-full h-10 rounded-t-lg border border-b-0 border-[rgba(245,183,79,0.2)] bg-gradient-to-b from-[rgba(245,183,79,0.14)] to-transparent flex items-center justify-center">
            <span className="r3-font-display text-xs font-extrabold text-[#f5b74f]">
              03
            </span>
          </div>
        </Link>
      </div>
    </section>
  );
}
