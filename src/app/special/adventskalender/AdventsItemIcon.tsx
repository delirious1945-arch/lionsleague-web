'use client';

import React from 'react';
import type { AdventsCurseType, AdventsRewardKind } from './types';

interface AdventsItemIconProps {
  kind?: AdventsRewardKind | string;
  curse?: AdventsCurseType;
  fallbackIcon?: string;
  size?: number;
  className?: string;
}

/**
 * Einheitlicher Icon-Renderer für Tablet & TV-Monitor von "Der verflixte Adventskalender".
 * Rendert für ausgewählte Items gestochen scharfe Custom-SVGs:
 * - steal_50 ("Verbrannte Mandeln"): Geröstete/verbrannte Mandeln mit Rauchakzent
 * - grinch_swap ("Der Grinch"): Markantes grünes Grinch-Gesicht
 * - curse_sitting / sitting ("Im Sitzen"): Barhocker
 */
export default function AdventsItemIcon({
  kind,
  curse,
  fallbackIcon = '🎁',
  size = 32,
  className = '',
}: AdventsItemIconProps) {
  const isGrinch = kind === 'grinch_swap';
  const isBurntAlmonds = kind === 'steal_50';
  const isBarStool = kind === 'curse_sitting' || curse === 'sitting';

  if (isGrinch) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`ak-custom-svg ${className}`.trim()}
        aria-hidden="true"
      >
        {/* Grüner pelziger Kopf (birnenförmig, klassische Grinch-Silhouette) */}
        <path
          d="M32 6C24 6 19 12 18 20C17 26 12 31 11 39C10 49 19 57 32 57C45 57 54 49 53 39C52 31 47 26 46 20C45 12 40 6 32 6Z"
          fill="#4ADE2A"
          stroke="#14532D"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Grüne Haarbüschel oben */}
        <path
          d="M27 7C26 3 29 2 31 5C33 1 37 2 36 6C39 4 41 6 39 9"
          stroke="#22C55E"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Wangenfell-Zacken links & rechts */}
        <path
          d="M12 36L8 39L12 42M52 36L56 39L52 42"
          stroke="#15803D"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Böse zusammengezogene Augenbrauen */}
        <path
          d="M18 24L29 29M46 24L35 29"
          stroke="#14532D"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Gelbe stechende Grinch-Augen */}
        <ellipse cx="24" cy="31" rx="4.2" ry="3" fill="#FDE047" stroke="#14532D" strokeWidth="1.8" />
        <ellipse cx="40" cy="31" rx="4.2" ry="3" fill="#FDE047" stroke="#14532D" strokeWidth="1.8" />
        <circle cx="24.8" cy="31" r="1.5" fill="#14532D" />
        <circle cx="39.2" cy="31" r="1.5" fill="#14532D" />
        {/* Kleine Stupsnase */}
        <path
          d="M30 37L32 39.5L34 37"
          stroke="#14532D"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Breites spitzbübisches Grinch-Grinsen */}
        <path
          d="M17 42C22 49.5 42 49.5 47 42"
          stroke="#14532D"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M16 40.5C16.5 42 18 42.8 19.5 42.5M48 40.5C47.5 42 46 42.8 44.5 42.5"
          stroke="#14532D"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (isBurntAlmonds) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`ak-custom-svg ${className}`.trim()}
        aria-hidden="true"
      >
        {/* Leichte Rauchwölkchen über den verbrannten Mandeln */}
        <path
          d="M23 16C21 12 24 9 23 5M33 14C31 10 35 7 33 3M43 17C41 13 44 10 43 6"
          stroke="#CBD5E1"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.82"
        />
        {/* Hintere dunkle verbrannte Mandel links */}
        <path
          d="M20 24C13 30 11 40 16 46C21 51 29 48 33 41C37 34 34 25 27 22C24 21 22 22 20 24Z"
          fill="#3B1D0E"
          stroke="#1C0E07"
          strokeWidth="2.4"
        />
        <path
          d="M18 35C21 31 25 28 28 27"
          stroke="#7C2D12"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Hintere verbrannte Mandel rechts */}
        <path
          d="M44 23C51 29 53 39 48 45C43 50 35 47 31 40C27 33 30 24 37 21C40 20 42 21 44 23Z"
          fill="#29140A"
          stroke="#140905"
          strokeWidth="2.4"
        />
        <path
          d="M45 34C42 30 39 27 36 26"
          stroke="#9A3412"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Vordere große angekokelte Mandel mit Glut-Rand */}
        <path
          d="M32 27C25 32 23 44 28 51C31 55 37 55 40 51C45 44 43 32 36 27C34.5 25.8 33.5 25.8 32 27Z"
          fill="#1F120C"
          stroke="#EA580C"
          strokeWidth="2.2"
        />
        {/* Verkohlte Texturlinien + kleine Glutpunkte */}
        <path
          d="M30 35C31 40 31 45 30 49M35 34C36 39 36 44 35 48"
          stroke="#57534E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="29" cy="48" r="1.8" fill="#F97316" />
        <circle cx="38" cy="44" r="1.5" fill="#FB923C" />
      </svg>
    );
  }

  if (isBarStool) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`ak-custom-svg ${className}`.trim()}
        aria-hidden="true"
      >
        {/* Runde gepolsterte Barhocker-Sitzfläche */}
        <ellipse
          cx="32"
          cy="14"
          rx="18"
          ry="6"
          fill="#D97706"
          stroke="#FEF3C7"
          strokeWidth="2.2"
        />
        <path
          d="M14 14V19C14 22.3 22.1 25 32 25C41.9 25 50 22.3 50 19V14"
          fill="#92400E"
          stroke="#FEF3C7"
          strokeWidth="2.2"
        />
        {/* Lange leicht ausgestellte Barhocker-Beine */}
        <path
          d="M21 24L15 57M43 24L49 57M28 25L26 55M36 25L38 55"
          stroke="#E2E8F0"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Umlaufender Fußring */}
        <ellipse
          cx="32"
          cy="43"
          rx="14.5"
          ry="3.2"
          stroke="#FBBF24"
          strokeWidth="2.6"
        />
      </svg>
    );
  }

  return (
    <span
      className={`ak-emoji-icon ${className}`.trim()}
      style={{ fontSize: `${size}px`, lineHeight: 1 }}
      aria-hidden="true"
    >
      {fallbackIcon}
    </span>
  );
}
