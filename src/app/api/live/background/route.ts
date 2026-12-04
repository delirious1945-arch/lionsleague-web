import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

function resolveRowUrl(row?: {
  background_id?: string | null;
  preset_url?: string | null;
}): string | null {
  if (!row) return null;
  if (row.background_id) {
    return `/api/live/background/image/${String(row.background_id)}`;
  }
  if (row.preset_url && typeof row.preset_url === 'string' && row.preset_url.startsWith('/')) {
    return row.preset_url;
  }
  return null;
}

/**
 * Liefert das für ein Board gültige Hintergrundbild der Live-Monitore.
 * Reihenfolge: Board-Einstellung -> globale Einstellung -> null (Standardbild).
 * Fällt bei jedem Fehler auf null zurück, damit die Monitore nie ausfallen.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawBoard = searchParams.get('board') || '';
  const board = /^\d{1,2}$/.test(rawBoard) ? rawBoard : '';

  try {
    const rows = await sql`
      SELECT scope, background_id, preset_url, use_default, updated_at
      FROM live_monitor_settings
      WHERE scope = 'global' OR scope = ${board}
    `;

    const boardRow = rows.find((r) => r.scope === board) as
      | { background_id?: string | null; preset_url?: string | null; use_default?: boolean; updated_at?: string }
      | undefined;
    const globalRow = rows.find((r) => r.scope === 'global') as
      | { background_id?: string | null; preset_url?: string | null; use_default?: boolean; updated_at?: string }
      | undefined;

    let url: string | null = null;
    let source: 'board' | 'global' | 'default' = 'default';

    if (boardRow) {
      if (boardRow.use_default) {
        url = null;
        source = 'default';
      } else {
        const boardUrl = resolveRowUrl(boardRow);
        if (boardUrl) {
          url = boardUrl;
          source = 'board';
        } else {
          const globalUrl = resolveRowUrl(globalRow);
          if (globalUrl) {
            url = globalUrl;
            source = 'global';
          }
        }
      }
    } else {
      const globalUrl = resolveRowUrl(globalRow);
      if (globalUrl) {
        url = globalUrl;
        source = 'global';
      }
    }

    return NextResponse.json(
      { url, source },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { url: null, source: 'default' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
