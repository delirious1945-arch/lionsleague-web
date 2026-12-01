import React from 'react';
import { Metadata } from 'next';
import { getSessionAction } from '@/app/actions';
import { getPlayers } from '@/lib/data';
import CricketClient from './CricketClient';

export const metadata: Metadata = {
  title: 'Darts Cricket (Klassik & Cut-Throat) | Lions Weyhausen',
  description: 'OCHE Cricket Matchroom – Standard Cricket, Cut-Throat & No Score mit Tablet-Steuerung und Zuschauer-Board',
};

export const dynamic = 'force-dynamic';

export default async function SpecialCricketPage() {
  const session = await getSessionAction().catch(() => null);
  const players = await getPlayers().catch(() => []);

  return <CricketClient players={players} currentUser={session} />;
}
