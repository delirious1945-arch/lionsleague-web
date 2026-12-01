import React from 'react';
import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionAction } from '@/app/actions';
import { canAccessSpecialArena } from '@/lib/session';
import SpecialHubClient from './SpecialHubClient';

export const metadata: Metadata = {
  title: 'Darts Fun Arena | Lions Weyhausen',
  description: 'Wähle dein Spiel in der Darts Fun Arena der Lions Weyhausen.',
};

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<{ board?: string }>;
}

export default async function SpecialHubPage({ searchParams }: PageProps) {
  const session = await getSessionAction();
  if (!session || !canAccessSpecialArena(session)) {
    redirect('/');
  }

  const resolvedParams = await searchParams;
  return (
    <SpecialHubClient
      user={session}
      initialBoard={resolvedParams.board ?? null}
    />
  );
}
