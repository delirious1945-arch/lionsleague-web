import React from 'react';
import { cookies } from 'next/headers';
import { getEventLeaderboard, WEIHNACHTSFEIER_EVENT_ID } from '@/lib/eventRanking';
import { parseUserSession } from '@/lib/session';
import WeihnachtsfeierClient from './WeihnachtsfeierClient';

export const metadata = {
  title: 'Weihnachtsfeier 11.12. · Live-Leaderboard | Lions Weyhausen',
  description:
    'Live-Rangliste für die Lions Weihnachtsfeier am 11.12. – 1 Punkt pro Sieg in der Darts Fun Arena.',
};

export const dynamic = 'force-dynamic';

export default async function WeihnachtsfeierPage() {
  const cookieStore = await cookies();
  const session = parseUserSession(cookieStore.get('lions_user')?.value);
  const initialData = await getEventLeaderboard(WEIHNACHTSFEIER_EVENT_ID);

  return (
    <WeihnachtsfeierClient
      initialData={initialData}
      isAdmin={session?.role === 'admin'}
    />
  );
}
