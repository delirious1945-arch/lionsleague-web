import React from 'react';
import { Metadata } from 'next';
import { getSessionAction } from '@/app/actions';
import { getPlayers } from '@/lib/data';
import Connect4Client from './Connect4Client';

export const metadata: Metadata = {
  title: 'Darts Connect 4 (Vier Gewinnt) | Lions Weyhausen',
  description: 'Darts Connect 4 – 7×6 Schwerkraft-Gitter mit 3-Aufnahmen-Rotation (1–20), Tablet-Cockpit & Zuschauer-Monitor',
};

export const dynamic = 'force-dynamic';

export default async function SpecialConnect4Page() {
  const session = await getSessionAction().catch(() => null);
  const players = await getPlayers().catch(() => []);

  return <Connect4Client players={players} currentUser={session} />;
}
