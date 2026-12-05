import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  WEIHNACHTSFEIER_EVENT_ID,
  deleteEventMatch,
  getEventLeaderboard,
  recordEventMatch,
} from '@/lib/eventRanking';
import { parseUserSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const eventId =
      req.nextUrl.searchParams.get('eventId') || WEIHNACHTSFEIER_EVENT_ID;
    const data = await getEventLeaderboard(eventId);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (err) {
    console.error('[event-ranking GET]', err);
    return NextResponse.json(
      { error: 'Fehler beim Laden des Weihnachts-Rankings' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await recordEventMatch({
      eventId: body.eventId || WEIHNACHTSFEIER_EVENT_ID,
      sessionId: String(body.sessionId || ''),
      gameType: String(body.gameType || ''),
      gameTitle: String(body.gameTitle || ''),
      boardId: body.boardId ? String(body.boardId) : undefined,
      isTeamGame: Boolean(body.isTeamGame),
      participants: Array.isArray(body.participants) ? body.participants.map(String) : [],
      winners: Array.isArray(body.winners) ? body.winners.map(String) : [],
      summary: body.summary ? String(body.summary) : undefined,
    });

    if (!result.ok) {
      const status =
        result.code === 'already_booked' ? 409 : result.code === 'cooldown' ? 422 : 400;
      return NextResponse.json(result, { status });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error('[event-ranking POST]', err);
    return NextResponse.json(
      { ok: false, message: 'Serverfehler beim Verbuchen des Sieges.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const session = parseUserSession(cookieStore.get('lions_user')?.value);
    if (!session || session.role !== 'admin') {
      return NextResponse.json(
        { error: 'Nur Admins dürfen gewertete Spiele stornieren.' },
        { status: 403 }
      );
    }

    const idParam = req.nextUrl.searchParams.get('id');
    const id = idParam ? parseInt(idParam, 10) : NaN;
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: 'Ungültige Spiel-ID.' }, { status: 400 });
    }

    const ok = await deleteEventMatch(id);
    if (!ok) {
      return NextResponse.json({ error: 'Eintrag nicht gefunden.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[event-ranking DELETE]', err);
    return NextResponse.json({ error: 'Fehler beim Löschen.' }, { status: 500 });
  }
}
