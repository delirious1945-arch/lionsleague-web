import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Liefert ein hochgeladenes Hintergrundbild. Die URL enthält die eindeutige ID,
 * der Inhalt ändert sich nie -> dauerhaft cachebar (schnell auf dem Fire TV Stick).
 */
export async function GET(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return new Response('Nicht gefunden', { status: 404 });
  }

  try {
    const rows = await sql`
      SELECT mime_type, data FROM live_backgrounds WHERE id = ${id} LIMIT 1
    `;
    const row = rows[0];
    if (!row) return new Response('Nicht gefunden', { status: 404 });

    return new Response(new Uint8Array(row.data as Buffer), {
      headers: {
        'Content-Type': String(row.mime_type),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Fehler', { status: 500 });
  }
}
