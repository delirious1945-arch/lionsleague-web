import React from 'react';
import PlayerAvatar from './PlayerAvatar';
import { Top26Player } from '@/lib/data';
import { getShortName } from '@/lib/scoring';
import { Target } from 'lucide-react';

interface KingsOf26Props {
  top26: Top26Player[];
}

export default function KingsOf26({ top26 }: KingsOf26Props) {
  // Gruppieren nach Anzahl (gleiche Logik wie bisher)
  const groups: { count: number; players: Top26Player[] }[] = [];
  for (const p of top26) {
    let grp = groups.find((g) => g.count === p.count_26);
    if (!grp) {
      grp = { count: p.count_26, players: [] };
      groups.push(grp);
    }
    grp.players.push(p);
  }

  const top3Ranks = groups.slice(0, 3);

  return (
    <section className="r3-card p-5 flex-1">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <span className="r3-eyebrow">KINGS OF 26 · KLASSIKER</span>
          <h2 className="r3-font-display text-lg font-extrabold text-white tracking-tight mt-1">
            26er Könige
          </h2>
        </div>
        <span className="r3-pill r3-pill-gold">
          <Target className="w-3 h-3" />
          TOP 3
        </span>
      </div>

      <p className="text-[11px] text-[#8794a7] mb-3.5">
        Ist zwar keine 180, aber trotzdem ein echter Klassiker.
      </p>

      {/* Top 3 Ränge immer direkt sichtbar */}
      <div className="space-y-2">
        {top3Ranks.length > 0 ? (
          top3Ranks.map((grp, idx) => {
            const namesStr = grp.players
              .map((p) => getShortName(p.player_name))
              .join(' & ');
            const teamsUnique = Array.from(
              new Set(grp.players.map((p) => p.team))
            ).join(' & ');
            const isFirst = idx === 0;
            const rankClass =
              idx === 0
                ? 'r3-rank-3'
                : idx === 1
                ? 'r3-rank-2'
                : 'r3-rank-badge';

            return (
              <div
                key={idx}
                className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-all ${
                  isFirst
                    ? 'border-[rgba(245,183,79,0.3)] bg-[rgba(245,183,79,0.08)]'
                    : 'border-[rgba(164,187,215,0.1)] bg-white/[0.025]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`r3-rank-badge ${rankClass}`}>
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <div className="flex -space-x-2 shrink-0">
                    {grp.players.slice(0, 2).map((p, pIdx) => (
                      <PlayerAvatar
                        key={pIdx}
                        name={p.player_name}
                        size={30}
                        borderColor={isFirst ? '#f5b74f' : '#64748b'}
                      />
                    ))}
                  </div>

                  <div className="min-w-0">
                    <div
                      className="text-xs font-bold text-[#f2f6fa] truncate"
                      title={namesStr}
                    >
                      {namesStr}
                    </div>
                    <div className="text-[10px] font-semibold text-[#8794a7] uppercase tracking-wider">
                      {teamsUnique}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 ml-2">
                  <b
                    className={`r3-font-display text-lg font-extrabold leading-none ${
                      isFirst ? 'text-[#f5b74f]' : 'text-[#cbd5e1]'
                    }`}
                  >
                    {grp.count}×
                  </b>
                  <span className="block text-[9px] font-bold uppercase tracking-wider text-[#68778c] mt-0.5">
                    26er
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-6 text-[#8794a7] text-xs">
            Noch keine 26er geworfen 🎯
          </div>
        )}
      </div>
    </section>
  );
}
