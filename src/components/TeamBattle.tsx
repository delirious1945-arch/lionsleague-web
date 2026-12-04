import React from 'react';
import { TeamBattleStats } from '@/lib/data';
import { TrendingUp, Sparkles } from 'lucide-react';

interface TeamBattleProps {
  stats: TeamBattleStats;
}

export default function TeamBattle({ stats }: TeamBattleProps) {
  const getPercentages = (valA: number, valB: number) => {
    const total = valA + valB;
    if (total === 0) return { pctA: 50, pctB: 50 };
    const pctA = Math.round((valA / total) * 100);
    const pctB = 100 - pctA;
    return { pctA, pctB };
  };

  interface RowItem {
    label: string;
    valA: string | number;
    valB: string | number;
    rawA: number;
    rawB: number;
    pctA: number;
    pctB: number;
    sub?: boolean;
    highlight?: boolean;
  }

  const rows: RowItem[] = [
    {
      label: 'Gesamt-Average',
      valA: stats.avg_a.toFixed(1),
      valB: stats.avg_b.toFixed(1),
      rawA: stats.avg_a,
      rawB: stats.avg_b,
      ...getPercentages(stats.avg_a, stats.avg_b),
    },
    {
      label: 'Average 9 Darts',
      valA: stats.avg9_a.toFixed(1),
      valB: stats.avg9_b.toFixed(1),
      rawA: stats.avg9_a,
      rawB: stats.avg9_b,
      ...getPercentages(stats.avg9_a, stats.avg9_b),
    },
    {
      label: 'Average 18 Darts',
      valA: stats.avg18_a.toFixed(1),
      valB: stats.avg18_b.toFixed(1),
      rawA: stats.avg18_a,
      rawB: stats.avg18_b,
      ...getPercentages(stats.avg18_a, stats.avg18_b),
    },
    {
      label: 'Anzahl High Finish',
      valA: stats.hf_a,
      valB: stats.hf_b,
      rawA: stats.hf_a,
      rawB: stats.hf_b,
      ...getPercentages(stats.hf_a, stats.hf_b),
    },
    {
      label: 'Specials',
      valA: stats.specials_a,
      valB: stats.specials_b,
      rawA: stats.specials_a,
      rawB: stats.specials_b,
      ...getPercentages(stats.specials_a, stats.specials_b),
    },
    {
      label: 'Gewonnene Sets',
      valA: stats.sets_won_a,
      valB: stats.sets_won_b,
      rawA: stats.sets_won_a,
      rawB: stats.sets_won_b,
      ...getPercentages(stats.sets_won_a, stats.sets_won_b),
      highlight: true,
    },
    {
      label: '↳ Legs (Single)',
      valA: stats.single_legs_a,
      valB: stats.single_legs_b,
      rawA: stats.single_legs_a,
      rawB: stats.single_legs_b,
      ...getPercentages(stats.single_legs_a, stats.single_legs_b),
      sub: true,
    },
    {
      label: '↳ Legs (Doppel)',
      valA: stats.double_legs_a,
      valB: stats.double_legs_b,
      rawA: stats.double_legs_a,
      rawB: stats.double_legs_b,
      ...getPercentages(stats.double_legs_a, stats.double_legs_b),
      sub: true,
    },
    {
      label: 'Gewonnene Legs Gesamt',
      valA: stats.total_legs_a,
      valB: stats.total_legs_b,
      rawA: stats.total_legs_a,
      rawB: stats.total_legs_b,
      ...getPercentages(stats.total_legs_a, stats.total_legs_b),
      highlight: true,
    },
  ];

  const aLeads = rows.filter((r) => r.rawA > r.rawB).length;
  const bLeads = rows.filter((r) => r.rawB > r.rawA).length;
  const leaderText =
    aLeads > bLeads
      ? `A-Team führt in ${aLeads} von ${rows.length} Kategorien`
      : bLeads > aLeads
      ? `B-Team führt in ${bLeads} von ${rows.length} Kategorien`
      : `Ausgeglichenes Duell (${aLeads} : ${bLeads} Kategorien)`;

  return (
    <section className="r3-card p-5 h-full flex flex-col justify-between" id="teambattle">
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2 mb-5">
          <div>
            <span className="r3-eyebrow">TEAMVERGLEICH</span>
            <h2 className="r3-font-display text-lg font-extrabold text-white tracking-tight mt-1">
              A-Team <span className="text-[#62738a] font-semibold text-sm mx-0.5">vs.</span> B-Team
            </h2>
          </div>
          <span className="r3-pill r3-pill-muted">
            <Sparkles className="w-3 h-3 text-[#f5b74f]" />
            {stats.specials_a + stats.specials_b} Specials
          </span>
        </div>

        {/* Score Head-to-Head */}
        <div className="grid grid-cols-[1fr_36px_1fr] items-center text-center mb-5 pb-4 border-b border-[rgba(164,187,215,0.1)]">
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full grid place-items-center text-xs font-extrabold bg-[#167ca2] text-white shadow-[0_0_14px_rgba(71,210,243,0.3)] r3-font-display">
                A
              </span>
              <strong className="r3-font-display text-2xl font-extrabold text-white leading-none">
                {stats.avg_a.toFixed(1)}
              </strong>
            </div>
            <small className="text-[9px] font-bold tracking-[1.1px] uppercase text-[#66768c] mt-1.5">
              Ø TEAM AVERAGE
            </small>
          </div>

          <span className="text-[10px] font-extrabold tracking-widest text-[#56667c] r3-font-display">
            VS
          </span>

          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full grid place-items-center text-xs font-extrabold bg-[#765c27] text-[#ffd98a] shadow-[0_0_14px_rgba(245,183,79,0.22)] r3-font-display">
                B
              </span>
              <strong className="r3-font-display text-2xl font-extrabold text-white leading-none">
                {stats.avg_b.toFixed(1)}
              </strong>
            </div>
            <small className="text-[9px] font-bold tracking-[1.1px] uppercase text-[#66768c] mt-1.5">
              Ø TEAM AVERAGE
            </small>
          </div>
        </div>

        {/* Alle 9 Kategorien mit Dual-Track-Balken */}
        <div className="space-y-2.5">
          {rows.map((row, idx) => (
            <div key={idx} className={row.sub ? 'pl-2 opacity-90' : ''}>
              <div className="flex items-center justify-between gap-2 mb-1 text-[11px]">
                <span
                  className={`truncate ${
                    row.sub
                      ? 'text-[#7f8fa6] font-medium'
                      : row.highlight
                      ? 'text-[#eef4fa] font-bold'
                      : 'text-[#a8b6c8] font-semibold'
                  }`}
                >
                  {row.label}
                </span>
                <span className="shrink-0 flex items-center gap-2.5 font-mono text-[11px] font-bold">
                  <b className="text-[#47d2f3]">{row.valA}</b>
                  <em className="not-italic text-[#f5b74f]">{row.valB}</em>
                </span>
              </div>

              <div className="r3-dual-track">
                <div
                  className="r3-dual-track-left transition-all duration-500"
                  style={{ width: `${Math.max(row.pctA, 4)}%` }}
                />
                <div
                  className="r3-dual-track-right transition-all duration-500"
                  style={{ width: `${Math.max(row.pctB, 4)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Battle Footer & Highlights */}
      <div className="border-t border-[rgba(164,187,215,0.12)] pt-3.5 mt-5 flex items-center gap-3">
        <div className="r3-metric-icon">
          <TrendingUp className="w-4 h-4" />
        </div>
        <div className="min-w-0 text-[11px] leading-snug">
          <strong className="block text-[#e0e8f0] font-bold truncate">
            {leaderText}
          </strong>
          <span className="text-[#8794a7]">
            Saison-Specials gesamt: {stats.specials_a + stats.specials_b} (Einzel &amp; Doppel)
          </span>
        </div>
      </div>
    </section>
  );
}
