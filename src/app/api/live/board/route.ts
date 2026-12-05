import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

const BOARD_UI_VERSION =
  process.env.VERCEL_GIT_COMMIT_SHA || '2026-11-27-herbstmeister-12h-v1';

export type GameType = 'idle' | 'doppelquote' | 'pdc_challenge' | 'fussball' | 'stellen_checken' | 'scoring_leiter' | 'darts_99' | 'tannenbaum' | 'adventskalender' | 'dartsgolf' | 'dartsrally' | 'cricket' | 'connect4';

export interface UnifiedLiveState {
  boardId: string;
  sessionId?: string;
  status: 'idle' | 'playing' | 'completed';
  gameType: GameType;
  gameTitle?: string;
  p1Name?: string;
  p2Name?: string;
  activePlayer?: 1 | 2;
  gameMode?: string;
  // Specific payload fields
  doppelquoteData?: any;
  pdcData?: any;
  fussballData?: any;
  fussballStats?: any;
  stellenCheckenData?: any;
  darts99Data?: any;
  tannenbaumData?: any;
  adventskalenderData?: any;
  dartsgolfData?: any;
  dartsrallyData?: any;
  cricketData?: any;
  connect4Data?: any;
  // Direct access fields for UI components
  currentTarget?: string;
  currentTargetIndex?: number;
  currentRound?: number;
  currentVisit?: number;
  totalVisits?: number;
  currentPart?: number;
  currentNumber?: number;
  recommendedRoute?: string;
  scoreP1?: number;
  scoreP2?: number;
  targetGoals?: number;
  ballPossession?: 1 | 2 | null;
  currentAction?: string;
  p1Stats?: any;
  p2Stats?: any;
  p1Checks?: number;
  p1Points?: number;
  p2Checks?: number;
  p2Points?: number;
  currentLevelIndex?: number;
  hitsInLevel?: number;
  levelVisits?: boolean[];
  eliminated?: boolean;
  clearedAll?: boolean;
  p1LevelIndex?: number;
  p1HitsInLevel?: number;
  p1LevelVisits?: boolean[];
  p1Eliminated?: boolean;
  p1ClearedAll?: boolean;
  p2LevelIndex?: number;
  p2HitsInLevel?: number;
  p2LevelVisits?: boolean[];
  p2Eliminated?: boolean;
  p2ClearedAll?: boolean;
  scoresP1?: any;
  scoresP2?: any;
  winner?: string;
  uiVersion?: string;
  updatedAt: number;
}

const defaultState = (boardId: string, sessionId?: string): UnifiedLiveState => ({
  boardId,
  sessionId: sessionId || 'idle',
  status: 'idle',
  gameType: 'idle',
  gameTitle: 'Warte auf Spielbeginn...',
  scoreP1: 0,
  scoreP2: 0,
  updatedAt: Date.now(),
});

// Schneller In-Memory Fallback
const inMemoryFallback: Record<string, UnifiedLiveState> = {
  '1': defaultState('1'),
  '2': defaultState('2'),
  '3': defaultState('3'),
  '4': defaultState('4'),
  '5': defaultState('5'),
};

// Normalisiert gespeicherte JSONB-Payloads (inkl. Schutz gegen doppelt serialisierte Strings/Arrays)
function unwrapStoredPayload(
  raw: unknown,
  boardId: string,
  sessionId: string,
  gameType: string,
  status: string
): Record<string, any> {
  let obj: Record<string, any> = {};
  try {
    if (typeof raw === 'string') {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed;
      }
    } else if (Array.isArray(raw)) {
      for (const item of raw) {
        if (typeof item === 'string') {
          try {
            const parsed = JSON.parse(item);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              obj = { ...obj, ...parsed };
            }
          } catch {}
        } else if (item && typeof item === 'object' && !Array.isArray(item)) {
          obj = { ...obj, ...(item as Record<string, any>) };
        }
      }
    } else if (raw && typeof raw === 'object') {
      obj = raw as Record<string, any>;
    }
  } catch {}

  return {
    ...obj,
    boardId: obj.boardId || boardId,
    sessionId: obj.sessionId || sessionId,
    gameType: obj.gameType || gameType,
    status: obj.status || status,
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const boardId = searchParams.get('board') || '1';

    try {
      const rows = await sql`
        SELECT session_id, game_type, status, payload, updated_at
        FROM board_live_sessions
        WHERE board_id = ${boardId}
        LIMIT 1;
      `;

      if (rows.length > 0) {
        const row = rows[0];
        const updatedAt = Number(row.updated_at);
        const ageMs = Date.now() - updatedAt;

        // Auto-Standby: Wenn älter als 25 Sekunden ohne Aktivität oder status === 'idle' -> sauberes Standby
        if (ageMs > 25 * 1000 || row.status === 'idle') {
          return NextResponse.json(
            { ...defaultState(boardId, row.session_id), uiVersion: BOARD_UI_VERSION },
            {
              headers: {
                'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
              },
            }
          );
        }

        const payload = unwrapStoredPayload(
          row.payload,
          boardId,
          String(row.session_id || 'legacy'),
          String(row.game_type || 'idle'),
          String(row.status || 'idle')
        );

        return NextResponse.json(
          { ...payload, uiVersion: BOARD_UI_VERSION },
          {
            headers: {
              'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
            },
          }
        );
      }
    } catch (dbErr) {
      console.error('Database read error in /api/live/board, using fallback:', dbErr);
    }

    const fallback = inMemoryFallback[boardId] || defaultState(boardId);
    if (fallback.status !== 'idle' && Date.now() - fallback.updatedAt > 25 * 1000) {
      inMemoryFallback[boardId] = defaultState(boardId);
      return NextResponse.json(
        { ...inMemoryFallback[boardId], uiVersion: BOARD_UI_VERSION },
        {
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
        }
      );
    }
    return NextResponse.json(
      { ...fallback, uiVersion: BOARD_UI_VERSION },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ...defaultState('1'), uiVersion: BOARD_UI_VERSION },
      { status: 200 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const data = await req.json();
    const boardId = String(data.boardId || data.board || '1');
    const sessionId = String(data.sessionId || 'legacy');
    const gameType = String(data.gameType || 'idle');
    const status = String(data.status || 'playing');
    const now = Date.now();

    // 1. Wenn ein Standby / Reset übermittelt wird
    if (status === 'idle' || data.reset === true) {
      const idlePayload = {
        ...defaultState(boardId, sessionId),
        updatedAt: now,
      };

      try {
        await sql`
          INSERT INTO board_live_sessions (board_id, session_id, game_type, status, payload, updated_at)
          VALUES (${boardId}, ${sessionId}, 'idle', 'idle', ${JSON.stringify(idlePayload)}::text::jsonb, ${now})
          ON CONFLICT (board_id) DO UPDATE SET
            session_id = EXCLUDED.session_id,
            game_type = 'idle',
            status = 'idle',
            payload = EXCLUDED.payload,
            updated_at = EXCLUDED.updated_at;
        `;
      } catch (dbErr) {
        console.error('Database write error in /api/live/board (idle):', dbErr);
      }

      inMemoryFallback[boardId] = idlePayload;
      return NextResponse.json({ ok: true, state: idlePayload });
    }

    // 1b. Schutz vor leeren Heartbeats: niemals Spielernamen oder Spielstand überschreiben
    const isBareHeartbeat =
      data.heartbeat === true ||
      (!data.p1Name &&
        !data.doppelquoteData &&
        !data.pdcData &&
        !data.fussballData &&
        !data.stellenCheckenData &&
        !data.darts99Data &&
        !data.tannenbaumData &&
        !data.adventskalenderData &&
        !data.dartsgolfData &&
        !data.dartsrallyData &&
        !data.cricketData &&
        !data.connect4Data);

    if (isBareHeartbeat) {
      try {
        await sql`
          UPDATE board_live_sessions
          SET updated_at = ${now},
              payload = (
                CASE
                  WHEN jsonb_typeof(payload) = 'object' THEN payload
                  WHEN jsonb_typeof(payload) = 'string' THEN (payload #>> '{}')::jsonb
                  WHEN jsonb_typeof(payload) = 'array' AND jsonb_typeof(payload->0) = 'string' THEN (payload->>0)::jsonb
                  WHEN jsonb_typeof(payload) = 'array' AND jsonb_typeof(payload->0) = 'object' THEN payload->0
                  ELSE '{}'::jsonb
                END
              ) || jsonb_build_object('updatedAt', ${now}::bigint)
          WHERE board_id = ${boardId}
            AND session_id = ${sessionId}
            AND game_type = ${gameType};
        `;
      } catch (dbErr) {
        console.error('Database heartbeat error in /api/live/board:', dbErr);
      }

      const existingFallback = inMemoryFallback[boardId];
      if (
        existingFallback &&
        existingFallback.sessionId === sessionId &&
        existingFallback.gameType === gameType
      ) {
        inMemoryFallback[boardId] = {
          ...existingFallback,
          updatedAt: now,
        };
      }

      return NextResponse.json({ ok: true, heartbeat: true });
    }

    // 2. Aktives Spiel-Update mit sauberem Snapshot (kein Vermischen mit alten Spieldaten!)
    const payload: UnifiedLiveState = {
      ...data,
      boardId,
      sessionId,
      gameType: gameType as GameType,
      status: status as 'playing' | 'completed',
      updatedAt: now,
    };

    try {
      await sql`
        INSERT INTO board_live_sessions (board_id, session_id, game_type, status, payload, updated_at)
        VALUES (${boardId}, ${sessionId}, ${gameType}, ${status}, ${JSON.stringify(payload)}::text::jsonb, ${now})
        ON CONFLICT (board_id) DO UPDATE SET
          session_id = EXCLUDED.session_id,
          game_type = EXCLUDED.game_type,
          status = EXCLUDED.status,
          payload = EXCLUDED.payload,
          updated_at = EXCLUDED.updated_at;
      `;
    } catch (dbErr) {
      console.error('Database write error in /api/live/board:', dbErr);
    }

    inMemoryFallback[boardId] = payload;
    return NextResponse.json({ ok: true, state: payload });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Invalid payload' }, { status: 400 });
  }
}
