'use client';

import React, { useState } from 'react';
import { ExternalLink, Trophy, BarChart3, Star } from 'lucide-react';

export default function LigaClient() {
  const [activeTab, setActiveTab] = useState<'A-Team' | 'B-Team'>('A-Team');

  const isATeam = activeTab === 'A-Team';
  const eventId = isATeam ? '1343' : '1347';
  const staffel = isATeam ? '2. Kreisklasse Staffel 07' : '2. Kreisklasse Staffel 11';
  const teamLabel = isATeam ? 'Lions Weyhausen A' : 'Lions Weyhausen B';

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Title */}
      <section className="r3-page-title !mb-2">
        <div>
          <span className="r3-pill r3-pill-cyan">BBDV · 3K DARTS PORTAL</span>
          <h1>Liga-Tabellen &amp; Staffeln</h1>
          <p>
            Offizielle Tabellen, Statistiken und Bestleistungen der 2. Kreisklasse Staffel 07 (A-Team) und Staffel 11 (B-Team).
          </p>
        </div>
      </section>

      {/* Team Tabs */}
      <div className="r3-tabs">
        <button
          type="button"
          onClick={() => setActiveTab('A-Team')}
          className={`r3-tab-btn ${activeTab === 'A-Team' ? 'active' : ''}`}
        >
          <span>🦁</span> A-Team (Staffel 07)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('B-Team')}
          className={`r3-tab-btn ${activeTab === 'B-Team' ? 'active-gold' : ''}`}
        >
          <span>🐯</span> B-Team (Staffel 11)
        </button>
      </div>

      {/* Main Portal Card */}
      <section className="r3-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[rgba(164,187,215,0.12)] pb-5">
          <div>
            <span className={`r3-pill ${isATeam ? 'r3-pill-cyan' : 'r3-pill-gold'}`}>
              {staffel}
            </span>
            <h2 className="r3-font-display text-2xl sm:text-3xl font-extrabold text-white mt-3">
              {isATeam ? '🦁' : '🐯'} {teamLabel}
            </h2>
            <p className="text-sm text-[#8794a7] mt-1.5 max-w-2xl">
              Offizielle Tabellen, Spielpläne, Averages und Bestleistungen direkt im{' '}
              <strong className="text-[#eef4fa]">3K Darts Verbandsportal</strong>.
            </p>
          </div>
          <span className="r3-pill r3-pill-green self-start">OFFIZIELLES PORTAL</span>
        </div>

        {/* 3 Direkt-Karten zum 3K Portal */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a
            href={`https://portal.3k-darts.com/frontend/events/10/event/${eventId}/table`}
            target="_blank"
            rel="noopener noreferrer"
            className="r3-metric-card r3-metric-accent flex flex-col justify-between gap-4 group no-underline"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="r3-metric-icon">
                <Trophy className="w-4 h-4" />
              </div>
              <ExternalLink className="w-4 h-4 text-[#47d2f3] opacity-70 group-hover:opacity-100 transition-opacity" />
            </div>
            <div>
              <span className="r3-eyebrow">VERBANDSTABELLE</span>
              <strong className="block r3-font-display text-lg font-extrabold text-white mt-1 group-hover:text-[#47d2f3] transition-colors">
                Tabelle öffnen
              </strong>
              <small className="block text-xs text-[#8794a7] mt-1">
                Aktuelle Platzierungen, Punkte &amp; Leg-Differenz
              </small>
            </div>
          </a>

          <a
            href={`https://portal.3k-darts.com/frontend/events/10/event/${eventId}/statistics/statistics`}
            target="_blank"
            rel="noopener noreferrer"
            className="r3-metric-card flex flex-col justify-between gap-4 group no-underline"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="r3-metric-icon">
                <BarChart3 className="w-4 h-4" />
              </div>
              <ExternalLink className="w-4 h-4 text-[#8794a7] group-hover:text-[#47d2f3] transition-colors" />
            </div>
            <div>
              <span className="r3-eyebrow">STAFFEL-STATISTIKEN</span>
              <strong className="block r3-font-display text-lg font-extrabold text-white mt-1 group-hover:text-[#47d2f3] transition-colors">
                Rangliste &amp; Averages
              </strong>
              <small className="block text-xs text-[#8794a7] mt-1">
                Spieler-Rankings und 3-Dart-Schnitt der Staffel
              </small>
            </div>
          </a>

          <a
            href={`https://portal.3k-darts.com/frontend/events/10/event/${eventId}/performances`}
            target="_blank"
            rel="noopener noreferrer"
            className="r3-metric-card flex flex-col justify-between gap-4 group no-underline"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="r3-metric-icon gold">
                <Star className="w-4 h-4" />
              </div>
              <ExternalLink className="w-4 h-4 text-[#8794a7] group-hover:text-[#f5b74f] transition-colors" />
            </div>
            <div>
              <span className="r3-eyebrow">HIGHLIGHTS</span>
              <strong className="block r3-font-display text-lg font-extrabold text-white mt-1 group-hover:text-[#f5b74f] transition-colors">
                Bestleistungen &amp; Specials
              </strong>
              <small className="block text-xs text-[#8794a7] mt-1">
                180er, High Finishes und Short Games im Überblick
              </small>
            </div>
          </a>
        </div>
      </section>
    </div>
  );
}
