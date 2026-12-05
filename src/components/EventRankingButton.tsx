'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Trophy, AlertTriangle } from 'lucide-react';
import { isComputerOrInvalidName, normalizeEventPlayerName } from '@/lib/eventRankingShared';

interface EventRankingButtonProps {
  sessionId: string;
  gameType: string;
  gameTitle: string;
  boardId?: string;
  participants: string[];
  winners: string[];
  isTeamGame?: boolean;
  summary?: string;
}

export default function EventRankingButton({
  sessionId,
  gameType,
  gameTitle,
  boardId,
  participants,
  winners,
  isTeamGame = false,
  summary,
}: EventRankingButtonProps) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'booked' | 'error'>('idle');
  const [feedback, setFeedback] = useState<string>('');

  const cleanParticipants = useMemo(
    () =>
      Array.from(
        new Set(
          participants
            .map(normalizeEventPlayerName)
            .filter((name) => name && !isComputerOrInvalidName(name))
        )
      ),
    [participants]
  );

  const cleanWinners = useMemo(
    () =>
      Array.from(
        new Set(
          winners
            .map(normalizeEventPlayerName)
            .filter((name) => name && !isComputerOrInvalidName(name))
        )
      ),
    [winners]
  );

  useEffect(() => {
    setStatus('idle');
    setFeedback('');
  }, [sessionId]);

  if (cleanParticipants.length < 2) {
    return (
      <div className="mt-2 text-[11px] text-slate-400 text-center">
        Solo- &amp; Computer-Spiele zählen nicht für das Weihnachts-Ranking (11.12.).
      </div>
    );
  }

  if (cleanWinners.length === 0) {
    return null;
  }

  const handleBook = async () => {
    if (status === 'loading' || status === 'booked') return;
    setStatus('loading');
    setFeedback('');
    try {
      const res = await fetch('/api/event-ranking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          gameType,
          gameTitle,
          boardId,
          isTeamGame,
          participants: cleanParticipants,
          winners: cleanWinners,
          summary,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatus('booked');
        setFeedback(
          data.message || `+1 Punkt für ${cleanWinners.join(' & ')} im Weihnachts-Ranking!`
        );
        try {
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            const bc = new BroadcastChannel('lions_event_ranking_sync');
            bc.postMessage({ type: 'updated', at: Date.now() });
            bc.close();
          }
        } catch {}
      } else if (res.status === 409) {
        setStatus('booked');
        setFeedback(data.message || 'Dieses Spiel wurde bereits verbucht.');
      } else {
        setStatus('error');
        setFeedback(data.message || 'Verbuchung nicht möglich.');
      }
    } catch {
      setStatus('error');
      setFeedback('Netzwerkfehler beim Verbuchen.');
    }
  };

  if (status === 'booked') {
    return (
      <div className="mt-2 inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs sm:text-sm font-bold">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>{feedback}</span>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col items-center gap-2 w-full">
      <button
        type="button"
        onClick={handleBook}
        disabled={status === 'loading'}
        className="min-h-[52px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 disabled:opacity-60 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
      >
        <Trophy className="w-4 h-4 shrink-0" />
        <span>
          {status === 'loading'
            ? 'Verbuche...'
            : `Weihnachts-Ranking: +1 Pkt für ${cleanWinners.join(' & ')}`}
        </span>
      </button>
      {status === 'error' && feedback && (
        <div className="max-w-md px-3 py-2 rounded-lg bg-red-950/85 border border-red-500/50 text-red-200 text-xs font-semibold flex items-start gap-2 text-left">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{feedback}</span>
        </div>
      )}
    </div>
  );
}
