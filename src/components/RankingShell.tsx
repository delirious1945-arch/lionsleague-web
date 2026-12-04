'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutGrid,
  Users,
  Target,
  Table2,
  BarChart3,
  Settings,
  HelpCircle,
  ShieldCheck,
  Upload,
  Sliders,
  Menu,
  X,
  LogOut,
  ArrowLeftRight,
} from 'lucide-react';
import { logoutAction, UserSession } from '@/app/actions';
import PlayerAvatar from './PlayerAvatar';
import Footer from './Footer';

interface RankingShellProps {
  user: UserSession | null;
  seasons: string[];
  children: React.ReactNode;
}

export default function RankingShell({
  user,
  seasons,
  children,
}: RankingShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isAdmin = user?.role === 'admin';
  const currentSeason =
    searchParams.get('season') || seasons[0] || '2026/2027';

  useEffect(() => {
    try {
      localStorage.removeItem('lions_role_mode');
    } catch {}
  }, []);

  // Schließe Mobile-Drawer bei Routenwechsel
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, searchParams]);

  // Exakte Prüfung für den Bereich Ranking-System (OHNE /doppelquote, /training, /video, /special, Hub)
  const isRankingMode =
    (pathname === '/' && searchParams.get('mode') === 'ranking') ||
    pathname === '/spieler' ||
    pathname.startsWith('/spieler/') ||
    pathname === '/doppel' ||
    pathname.startsWith('/doppel/') ||
    pathname === '/teams' ||
    pathname.startsWith('/teams/') ||
    pathname === '/liga' ||
    pathname.startsWith('/liga/') ||
    pathname === '/analytics' ||
    pathname.startsWith('/analytics/') ||
    pathname === '/einstellungen' ||
    pathname.startsWith('/einstellungen/') ||
    pathname === '/hilfe' ||
    pathname.startsWith('/hilfe/') ||
    pathname === '/eingabe' ||
    pathname.startsWith('/eingabe/') ||
    pathname === '/verwaltung' ||
    pathname.startsWith('/verwaltung/') ||
    pathname === '/optionen' ||
    pathname.startsWith('/optionen/');

  if (!isRankingMode) {
    return (
      <div className="min-h-screen flex flex-col w-full max-w-[100vw] overflow-x-hidden">
        <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-6 py-3 sm:py-4 overflow-x-hidden">
          {children}
        </main>
        <Footer />
      </div>
    );
  }

  const seasonSuffix = searchParams.get('season')
    ? `season=${encodeURIComponent(currentSeason)}`
    : '';

  const withSeason = (href: string) => {
    if (!seasonSuffix) return href;
    return href.includes('?') ? `${href}&${seasonSuffix}` : `${href}?${seasonSuffix}`;
  };

  const mainNav = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      href: withSeason('/?mode=ranking'),
      active: pathname === '/' && searchParams.get('mode') === 'ranking',
      icon: LayoutGrid,
    },
    {
      id: 'spieler',
      label: 'Spieler',
      href: withSeason('/spieler'),
      active: pathname.startsWith('/spieler'),
      icon: Users,
    },
    {
      id: 'doppel',
      label: 'Doppel',
      href: withSeason('/doppel'),
      active: pathname === '/doppel' || pathname.startsWith('/doppel/'),
      icon: Target,
    },
    {
      id: 'liga',
      label: 'Liga',
      href: withSeason('/liga'),
      active: pathname.startsWith('/liga'),
      icon: Table2,
    },
    {
      id: 'analytics',
      label: 'Analytics',
      href: withSeason('/analytics'),
      active: pathname.startsWith('/analytics'),
      icon: BarChart3,
    },
  ];

  const systemNav = [
    {
      id: 'einstellungen',
      label: 'Einstellungen',
      href: '/einstellungen',
      active: pathname.startsWith('/einstellungen'),
      icon: Settings,
    },
    {
      id: 'hilfe',
      label: 'Hilfe & Regeln',
      href: '/hilfe',
      active: pathname.startsWith('/hilfe'),
      icon: HelpCircle,
    },
    {
      id: 'hub',
      label: 'Hauptauswahl / Training',
      href: '/',
      active: false,
      icon: ArrowLeftRight,
    },
  ];

  const adminNav = [
    {
      id: 'eingabe',
      label: 'Eingabe',
      href: withSeason('/eingabe'),
      active: pathname.startsWith('/eingabe'),
      icon: Upload,
    },
    {
      id: 'verwaltung',
      label: 'Verwaltung',
      href: withSeason('/verwaltung'),
      active: pathname.startsWith('/verwaltung'),
      icon: ShieldCheck,
      badge: 'ADMIN',
    },
    {
      id: 'optionen',
      label: 'Optionen',
      href: withSeason('/optionen'),
      active: pathname.startsWith('/optionen'),
      icon: Sliders,
    },
  ];

  const activeTitle =
    [...mainNav, ...systemNav, ...adminNav].find((item) => item.active)?.label ||
    (pathname.startsWith('/teams') ? 'Teams' : 'Ranking System');

  const handleSeasonChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value;
    const params = new URLSearchParams(searchParams.toString());
    params.set('season', selected);
    if (pathname === '/') {
      params.set('mode', 'ranking');
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAction();
      router.refresh();
    });
  };

  return (
    <div className="r3-shell" data-theme="dark">
      {/* Mobiler Backdrop-Scrim */}
      {mobileOpen && (
        <button
          type="button"
          className="r3-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Menü schließen"
        />
      )}

      {/* Linke feste Glassmorphism-Sidebar */}
      <aside
        className={`r3-sidebar fixed top-0 left-0 bottom-0 z-40 flex flex-col ${mobileOpen ? 'open' : ''}`}
      >
        <div className="r3-brand">
          <Link
            href={withSeason('/?mode=ranking')}
            className="flex items-center gap-3 min-w-0 group"
          >
            <div className="r3-brand-emblem group-hover:scale-105 transition-transform">
              <Image
                src="/logo.png"
                alt="Lions Weyhausen"
                width={34}
                height={34}
                className="w-full h-full object-contain drop-shadow-[0_0_10px_rgba(71,210,243,0.45)]"
                priority
              />
            </div>
            <div className="min-w-0">
              <div className="r3-brand-title">
                LIONS
                <br />
                WEYHAUSEN
              </div>
              <div className="r3-brand-sub">SC WEYHAUSEN · DARTS</div>
            </div>
          </Link>
          <button
            type="button"
            className="r3-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Navigation schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="r3-nav" aria-label="Hauptnavigation Ranking System">
          <span className="r3-nav-label">RANKING SYSTEM</span>
          {mainNav.map((item) => {
            const IconComp = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`r3-nav-item ${item.active ? 'active' : ''}`}
              >
                <IconComp className="w-[17px] h-[17px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          <span className="r3-nav-label spaced">SYSTEM</span>
          {systemNav.map((item) => {
            const IconComp = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`r3-nav-item ${item.active ? 'active' : ''}`}
              >
                <IconComp className="w-[17px] h-[17px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          {isAdmin && (
            <div className="r3-admin-box">
              <span className="r3-nav-label">ADMIN-BEREICH</span>
              {adminNav.map((item) => {
                const IconComp = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`r3-nav-item ${item.active ? 'admin-active' : ''}`}
                  >
                    <IconComp className="w-[17px] h-[17px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span className="r3-pill r3-pill-gold ml-auto !text-[9px] !py-1 !px-1.5">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        {/* Benutzerkarte unten in der Sidebar */}
        {user && (
          <div className="r3-user-card">
            <PlayerAvatar
              name={user.name}
              size={34}
              borderColor={isAdmin ? '#f5b74f' : '#47d2f3'}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-[#f2f6fa] truncate">
                {user.name}
              </div>
              <div className="text-[10px] font-semibold text-[#8794a7] truncate">
                {isAdmin ? 'Administrator' : 'Spieler'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isPending}
              title="Abmelden"
              className="p-1.5 rounded-lg text-[#8794a7] hover:text-[#ef7180] hover:bg-rose-500/15 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>

      {/* Rechter Inhaltsbereich */}
      <div className="r3-main-area">
        {/* Schlanke Glassmorphism Top-Bar */}
        <header className="r3-topbar">
          <button
            type="button"
            className="r3-menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Menü öffnen"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="r3-mobile-brand">
            <Image
              src="/logo.png"
              alt="Lions Weyhausen"
              width={26}
              height={26}
              className="w-6 h-6 object-contain shrink-0"
            />
            <strong className="r3-font-display text-sm font-extrabold text-white truncate">
              {activeTitle}
            </strong>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="r3-season-box">
              <span className="r3-season-label">SAISON</span>
              <select
                value={currentSeason}
                onChange={handleSeasonChange}
                className="r3-season-select"
                aria-label="Saison auswählen"
              >
                {seasons.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <Link
              href="/"
              className="r3-icon-btn hidden sm:inline-flex"
              title="Zurück zur Hauptauswahl (Training / Ranking)"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#47d2f3]" />
              <span>Modus</span>
            </Link>

            <span className="r3-pill r3-pill-cyan hidden md:inline-flex">
              v3.0
            </span>
          </div>
        </header>

        <main className="r3-content">{children}</main>

        <footer className="r3-footer">
          <span>© 2026/2027 SC Weyhausen von 1921 e.V. · Sparte Dartsport</span>
          <span>
            Ranking System <b>3.0</b>
          </span>
        </footer>

        <Footer />
      </div>
    </div>
  );
}
