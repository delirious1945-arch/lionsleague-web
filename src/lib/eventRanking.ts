import { sql } from '@/lib/db';
import {
  EVENT_OPPONENT_COOLDOWN,
  WEIHNACHTSFEIER_EVENT_ID,
  WEIHNACHTSFEIER_PARTICIPANTS,
  isComputerOrInvalidName,
  normalizeEventPlayerName,
  type EventLeaderboardEntry,
  type EventLeaderboardResponse,
  type EventRecentMatch,
} from '@/lib/eventRankingShared';

export {
  EVENT_OPPONENT_COOLDOWN,
  WEIHNACHTSFEIER_EVENT_ID,
  WEIHNACHTSFEIER_PARTICIPANTS,
  isComputerOrInvalidName,
  normalizeEventPlayerName,
  type EventLeaderboardEntry,
  type EventLeaderboardResponse,
  type EventRecentMatch,
};

let tableInitPromise: Promise<void> | null = null;

export async function ensureEventRankingTable(): Promise<void> {
  if (!tableInitPromise) {
    tableInitPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS event_ranking_matches (
          id SERIAL PRIMARY KEY,
          event_id TEXT NOT NULL,
          session_id TEXT NOT NULL,
          game_type TEXT NOT NULL,
          game_title TEXT NOT NULL,
          board_id TEXT,
          is_team_game BOOLEAN NOT NULL DEFAULT FALSE,
          participants_json JSONB NOT NULL,
          winners_json JSONB NOT NULL,
          summary TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (event_id, session_id)
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_event_ranking_event_created
        ON event_ranking_matches (event_id, created_at DESC, id DESC)
      `;
    })().catch((err) => {
      tableInitPromise = null;
      throw err;
    });
  }
  return tableInitPromise;
}

function parseJsonStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((v) => String(v));
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v));
    } catch {}
  }
  return [];
}

export interface EventMatchInput {
  eventId?: string;
  sessionId: string;
  gameType: string;
  gameTitle: string;
  boardId?: string;
  isTeamGame?: boolean;
  participants: string[];
  winners: string[];
  summary?: string;
}

export async function checkOpponentCooldown(
  eventId: string,
  participants: string[],
  isTeamGame: boolean
): Promise<{
  ok: boolean;
  message?: string;
  blockedPlayer?: string;
  blockedOpponent?: string;
  gamesRemaining?: number;
}> {
  if (isTeamGame) {
    return { ok: true };
  }

  await ensureEventRankingTable();

  const rows = await sql`
    SELECT id, participants_json
    FROM event_ranking_matches
    WHERE event_id = ${eventId}
      AND is_team_game = FALSE
    ORDER BY created_at DESC, id DESC
  `;

  for (const player of participants) {
    const playerLower = player.toLowerCase();
    // Die letzten 5 Einzel-/Nicht-Team-Spiele dieses Spielers sammeln
    const recentOpponentsPerGame: string[][] = [];
    for (const row of rows) {
      const rowPlayers = parseJsonStringArray(row.participants_json).map(normalizeEventPlayerName);
      if (rowPlayers.some((p) => p.toLowerCase() === playerLower)) {
        recentOpponentsPerGame.push(rowPlayers);
        if (recentOpponentsPerGame.length >= EVENT_OPPONENT_COOLDOWN) {
          break;
        }
      }
    }

    for (const opponent of participants) {
      if (opponent.toLowerCase() === playerLower) continue;
      const idx = recentOpponentsPerGame.findIndex((gamePlayers) =>
        gamePlayers.some((p) => p.toLowerCase() === opponent.toLowerCase())
      );
      if (idx !== -1) {
        const gamesRemaining = EVENT_OPPONENT_COOLDOWN - idx;
        return {
          ok: false,
          blockedPlayer: player,
          blockedOpponent: opponent,
          gamesRemaining,
          message: `Gegner-Sperre aktiv: ${player} muss noch ${gamesRemaining} andere ${
            gamesRemaining === 1 ? 'Partie' : 'Partien'
          } spielen, bevor ein Duell gegen ${opponent} wieder zählt (Ausnahme: Teamspiele).`,
        };
      }
    }
  }

  return { ok: true };
}

export async function recordEventMatch(input: EventMatchInput): Promise<{
  ok: boolean;
  code: 'created' | 'already_booked' | 'invalid' | 'cooldown';
  message: string;
  matchId?: number;
}> {
  const eventId = input.eventId || WEIHNACHTSFEIER_EVENT_ID;
  const sessionId = (input.sessionId || '').trim();
  if (!sessionId) {
    return { ok: false, code: 'invalid', message: 'Fehlende Session-ID.' };
  }

  const participants = Array.from(
    new Set(
      (input.participants || [])
        .map(normalizeEventPlayerName)
        .filter((name) => name && !isComputerOrInvalidName(name))
    )
  );
  const winners = Array.from(
    new Set(
      (input.winners || [])
        .map(normalizeEventPlayerName)
        .filter((name) => name && !isComputerOrInvalidName(name))
    )
  );

  if (participants.length < 2) {
    return {
      ok: false,
      code: 'invalid',
      message: 'Nur Spiele gegen mindestens einen echten Mitspieler zählen für das Weihnachts-Ranking.',
    };
  }
  if (winners.length === 0) {
    return {
      ok: false,
      code: 'invalid',
      message: 'Unentschieden oder Partien ohne Sieger werden nicht gewertet.',
    };
  }

  await ensureEventRankingTable();

  const existing = await sql`
    SELECT id FROM event_ranking_matches
    WHERE event_id = ${eventId} AND session_id = ${sessionId}
    LIMIT 1
  `;
  if (existing.length > 0) {
    return {
      ok: false,
      code: 'already_booked',
      message: 'Dieses Spiel wurde bereits im Weihnachts-Ranking verbucht.',
    };
  }

  const isTeamGame = Boolean(input.isTeamGame);
  const cooldown = await checkOpponentCooldown(eventId, participants, isTeamGame);
  if (!cooldown.ok) {
    return {
      ok: false,
      code: 'cooldown',
      message: cooldown.message || 'Gegner-Sperre (5 Spiele) ist noch aktiv.',
    };
  }

  const participantsJson = JSON.stringify(participants);
  const winnersJson = JSON.stringify(winners);

  const inserted = await sql`
    INSERT INTO event_ranking_matches (
      event_id,
      session_id,
      game_type,
      game_title,
      board_id,
      is_team_game,
      participants_json,
      winners_json,
      summary
    )
    VALUES (
      ${eventId},
      ${sessionId},
      ${input.gameType},
      ${input.gameTitle},
      ${input.boardId || null},
      ${isTeamGame},
      ${participantsJson}::text::jsonb,
      ${winnersJson}::text::jsonb,
      ${input.summary || null}
    )
    ON CONFLICT (event_id, session_id) DO NOTHING
    RETURNING id
  `;

  if (inserted.length === 0) {
    return {
      ok: false,
      code: 'already_booked',
      message: 'Dieses Spiel wurde bereits im Weihnachts-Ranking verbucht.',
    };
  }

  return {
    ok: true,
    code: 'created',
    matchId: Number(inserted[0].id),
    message: `+1 Punkt für ${winners.join(' & ')} verbucht!`,
  };
}

export async function getEventLeaderboard(
  eventId: string = WEIHNACHTSFEIER_EVENT_ID
): Promise<EventLeaderboardResponse> {
  await ensureEventRankingTable();

  const rows = await sql`
    SELECT
      id,
      game_type,
      game_title,
      board_id,
      is_team_game,
      participants_json,
      winners_json,
      summary,
      created_at
    FROM event_ranking_matches
    WHERE event_id = ${eventId}
    ORDER BY created_at DESC, id DESC
  `;

  const statsMap = new Map<
    string,
    {
      name: string;
      wins: number;
      gamesPlayed: number;
      lastWinAt: string | null;
      lastWinGame: string | null;
    }
  >();

  for (const name of WEIHNACHTSFEIER_PARTICIPANTS) {
    statsMap.set(name.toLowerCase(), {
      name,
      wins: 0,
      gamesPlayed: 0,
      lastWinAt: null,
      lastWinGame: null,
    });
  }

  const recentMatches: EventRecentMatch[] = [];

  for (const row of rows) {
    const participants = parseJsonStringArray(row.participants_json).map(normalizeEventPlayerName);
    const winners = parseJsonStringArray(row.winners_json).map(normalizeEventPlayerName);
    const createdAt = row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString();

    if (recentMatches.length < 25) {
      recentMatches.push({
        id: Number(row.id),
        gameType: String(row.game_type),
        gameTitle: String(row.game_title),
        boardId: row.board_id ? String(row.board_id) : null,
        isTeamGame: Boolean(row.is_team_game),
        participants,
        winners,
        summary: row.summary ? String(row.summary) : null,
        createdAt,
      });
    }

    for (const p of participants) {
      const key = p.toLowerCase();
      if (!statsMap.has(key)) {
        statsMap.set(key, {
          name: p,
          wins: 0,
          gamesPlayed: 0,
          lastWinAt: null,
          lastWinGame: null,
        });
      }
      statsMap.get(key)!.gamesPlayed += 1;
    }

    for (const w of winners) {
      const key = w.toLowerCase();
      if (!statsMap.has(key)) {
        statsMap.set(key, {
          name: w,
          wins: 0,
          gamesPlayed: 0,
          lastWinAt: null,
          lastWinGame: null,
        });
      }
      const entry = statsMap.get(key)!;
      entry.wins += 1;
      if (!entry.lastWinAt) {
        entry.lastWinAt = createdAt;
        entry.lastWinGame = String(row.game_title);
      }
    }
  }

  const sorted = Array.from(statsMap.values())
    .map((item) => {
      const winRate =
        item.gamesPlayed > 0 ? Math.round((item.wins / item.gamesPlayed) * 1000) / 10 : 0;
      return {
        rank: 0,
        name: item.name,
        wins: item.wins,
        gamesPlayed: item.gamesPlayed,
        losses: Math.max(0, item.gamesPlayed - item.wins),
        winRate,
        lastWinAt: item.lastWinAt,
        lastWinGame: item.lastWinGame,
      };
    })
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      if (b.gamesPlayed !== a.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
      return a.name.localeCompare(b.name, 'de');
    })
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return {
    eventId,
    cooldownGames: EVENT_OPPONENT_COOLDOWN,
    leaderboard: sorted,
    recentMatches,
    totalMatches: rows.length,
  };
}

export async function deleteEventMatch(id: number): Promise<boolean> {
  await ensureEventRankingTable();
  const deleted = await sql`
    DELETE FROM event_ranking_matches
    WHERE id = ${id}
    RETURNING id
  `;
  return deleted.length > 0;
}
