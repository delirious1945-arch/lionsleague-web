import React from 'react';
import { DashboardKPIs } from '@/lib/data';
import { getShortName } from '@/lib/scoring';
import { Target, Flame, CheckCircle2, Zap, Users } from 'lucide-react';

interface KPIBoxesProps {
  kpis: DashboardKPIs;
}

export default function KPIBoxes({ kpis }: KPIBoxesProps) {
  const items = [
    {
      tag: 'HIGHEST AVERAGE',
      sub: getShortName(kpis.highest_avg.player),
      val: kpis.highest_avg.value ? kpis.highest_avg.value.toFixed(1) : '0.0',
      icon: Target,
      accent: true,
      iconTone: '',
    },
    {
      tag: 'MEISTE 180ER',
      sub: getShortName(kpis.most_180s.player),
      val: `${kpis.most_180s.count}×`,
      icon: Flame,
      accent: false,
      iconTone: 'gold',
    },
    {
      tag: 'HIGH FINISH',
      sub: getShortName(kpis.highest_finish.player),
      val: kpis.highest_finish.value || 0,
      icon: CheckCircle2,
      accent: false,
      iconTone: 'green',
    },
    {
      tag: 'SHORT GAME',
      sub: getShortName(kpis.best_short_game.player),
      val: kpis.best_short_game.count,
      icon: Zap,
      accent: false,
      iconTone: '',
    },
    {
      tag: 'BESTES DOPPEL',
      sub: kpis.best_double.pair,
      val: `Ø ${kpis.best_double.avg ? kpis.best_double.avg.toFixed(1) : '0.0'}`,
      icon: Users,
      accent: false,
      iconTone: '',
    },
  ];

  return (
    <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
      {items.map((item, idx) => {
        const IconComp = item.icon;
        return (
          <div
            key={idx}
            className={`r3-metric-card ${item.accent ? 'r3-metric-accent' : ''}`}
          >
            <div
              className={`r3-metric-icon absolute right-3.5 top-3.5 ${item.iconTone}`}
            >
              <IconComp className="w-4 h-4" />
            </div>

            <span className="r3-eyebrow pr-10">{item.tag}</span>

            <strong
              className={`block r3-font-display text-2xl font-extrabold leading-none mt-4 mb-1.5 ${
                item.accent
                  ? 'text-[#47d2f3] drop-shadow-[0_0_16px_rgba(71,210,243,0.28)]'
                  : 'text-[#f2f6fa]'
              }`}
            >
              {item.val}
            </strong>

            <small
              className="block text-xs font-medium text-[#8794a7] truncate"
              title={item.sub}
            >
              {item.sub}
            </small>
          </div>
        );
      })}
    </section>
  );
}
