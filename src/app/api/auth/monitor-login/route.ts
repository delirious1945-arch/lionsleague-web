import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getBoardNumberFromSessionName } from '@/lib/session';
import { getPlayerBySlug, getPlayerSlug } from '@/lib/playerSlugs';

export const dynamic = 'force-dynamic';

/**
 * Authentifiziert einen Live-Monitor (Android TV / Fire TV App) anhand von
 * Benutzername und Passwort gegen die players-Tabelle und liefert die eindeutig
 * zugeordnete Board-ID ('1'..'5' für Board-Konten oder das 2-Buchstaben-Kürzel
 * für persönliche Spieler-Monitore).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const usernameInput = String(body?.username || '').trim();
    const passwordInput = String(body?.password || '').trim();

    if (!usernameInput) {
      return NextResponse.json(
        { success: false, error: 'Bitte gib einen Benutzernamen ein (z. B. Board 1 oder deinen Namen).' },
        { status: 400 }
      );
    }
    if (!passwordInput) {
      return NextResponse.json(
        { success: false, error: 'Bitte gib dein Passwort ein.' },
        { status: 400 }
      );
    }

    const u = usernameInput.toLowerCase();
    const slugMatch = getPlayerBySlug(u);

    const rows = await sql`
      SELECT id, name, team, password, must_change_password, role
      FROM players
    `;

    for (const row of rows) {
      const pName = String(row.name);
      const pNameLower = pName.toLowerCase();
      const firstNameLower = pNameLower.split(' ')[0];
      const pRole = String(row.role || 'player');

      const matchesUser =
        u === pNameLower ||
        (u === firstNameLower && !pNameLower.startsWith('board')) ||
        u === pNameLower.replace(/\s+/g, '') ||
        (slugMatch !== null && pNameLower === slugMatch.name.toLowerCase()) ||
        (u === 'admin' && pRole === 'admin');

      if (!matchesUser) continue;

      const storedPass = String(row.password || '');
      const mustChange = Number(row.must_change_password) === 1;
      const isInitialPw = passwordInput.toLowerCase() === 'lions2026';

      let passwordValid = false;
      if (mustChange) {
        passwordValid =
          isInitialPw ||
          passwordInput === storedPass ||
          passwordInput.toLowerCase() === storedPass.toLowerCase();
      } else {
        if (isInitialPw && storedPass.toLowerCase() !== 'lions2026') {
          return NextResponse.json(
            {
              success: false,
              error: 'Initial-Passwort abgelaufen. Bitte nutze dein persönliches Passwort.',
            },
            { status: 401 }
          );
        }
        passwordValid =
          passwordInput === storedPass ||
          passwordInput.toLowerCase() === storedPass.toLowerCase();
      }

      if (!passwordValid) {
        return NextResponse.json(
          { success: false, error: 'Falsches Passwort. Bitte prüfe deine Eingabe.' },
          { status: 401 }
        );
      }

      const boardNum = getBoardNumberFromSessionName(pName);
      const boardId = boardNum || getPlayerSlug(pName);
      const monitorType = boardNum ? 'board' : 'player';
      const displayLabel = boardNum
        ? `Board ${boardNum}`
        : `${pName} (${boardId.toUpperCase()})`;

      return NextResponse.json(
        {
          success: true,
          name: pName,
          role: pRole,
          team: String(row.team || ''),
          boardId,
          monitorType,
          displayLabel,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Benutzername nicht gefunden.' },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: 'Anmeldung aktuell nicht erreichbar. Bitte WLAN prüfen.' },
      { status: 500 }
    );
  }
}
