import React from 'react';
import Podium from '@/components/Podium';
import TeamBattle from '@/components/TeamBattle';
import KingsOf26 from '@/components/KingsOf26';
import LeaderboardCard from '@/components/LeaderboardCard';
import KPIBoxes from '@/components/KPIBoxes';
import DetailedMatrixTable from '@/components/DetailedMatrixTable';
import ModeSelectionHub from '@/components/ModeSelectionHub';
import { getDashboardData } from '@/lib/data';
import { getSessionAction } from './actions';
import { getLotteryDataAction } from './actions/lotteryActions';

interface PageProps {
  searchParams: Promise<{ season?: string; mode?: string }>;
}

export const dynamic = 'force-dynamic';

export default async function DashboardPage({ searchParams }: PageProps) {
  const session = await getSessionAction();
  if (!session) {
    return null;
  }

  const resolvedParams = await searchParams;
  const mode = resolvedParams.mode;

  // Wenn noch kein Modus (Ranking) gewählt wurde, zeigen wir den Einstiegs-Hub!
  if (mode !== 'ranking') {
    const lotteryData = await getLotteryDataAction();
    return (
      <ModeSelectionHub
        user={session}
        bannerWinner={lotteryData.bannerWinner}
        unacknowledgedWin={lotteryData.unacknowledgedWin}
      />
    );
  }

  const currentSeason = resolvedParams.season || '2026/2027';
  const data = await getDashboardData(currentSeason);
  const firstName = session.name?.trim().split(/\s+/)[0] || 'Spieler';

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Willkommens-Header (Ranking System 3.0) */}
      <section className="r3-page-title !mb-2">
        <div>
          <span className="r3-pill r3-pill-cyan">
            SAISON {currentSeason.replace('/', ' / ')}
          </span>
          <h1>
            Willkommen zurück, <span className="r3-accent">{firstName}.</span>
          </h1>
          <p>
            Hier ist der aktuelle Überblick über eure Liga-Performance und
            Gesamtwertung.
          </p>
        </div>

        <div className="r3-live-status" data-ui-id="DASHBOARD.STATUS.LIVE">
          <span className="r3-live-dot" />
          <div>
            <small className="block text-[9px] font-bold tracking-[1.1px] uppercase text-[#6e7e94] r3-font-display">
              DATENSTATUS
            </small>
            <strong className="block text-xs font-bold text-[#e6eef6] mt-0.5">
              Live aktualisiert
            </strong>
          </div>
        </div>
      </section>

      {/* 3-Spalten Haupt-Grid */}
      <div className="r3-dashboard-grid">
        {/* Spalte 1: Team Battle (alle 9 Kategorien) */}
        <div className="min-w-0">
          <TeamBattle stats={data.teamBattle} />
        </div>

        {/* Spalte 2: Top 3 Podium & Top 3 26er Könige */}
        <div className="min-w-0 space-y-4 flex flex-col">
          <Podium topMonth={data.topMonth} />
          <KingsOf26 top26={data.top26} />
        </div>

        {/* Spalte 3: Rangliste mit Schnellsuche */}
        <div className="min-w-0 r3-dashboard-col-leader">
          <LeaderboardCard leaderboard={data.leaderboard} />
        </div>
      </div>

      {/* 5 Full-Width KPI Summary Boxes */}
      <KPIBoxes kpis={data.kpis} />

      {/* Vollständige Punkteaufschlüsselung (Matrix Table) */}
      <DetailedMatrixTable leaderboard={data.leaderboard} />
    </div>
  );
}
