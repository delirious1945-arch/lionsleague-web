'use server';

import { revalidatePath } from 'next/cache';
import { sql } from '@/lib/db';
import { getSessionAction } from '@/app/actions';

export interface LiveBackgroundItem {
  id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  uploaded_by: string | null;
  url: string;
}

export interface LiveMonitorSettingRow {
  scope: string;
  background_id: string | null;
  preset_url: string | null;
  use_default: boolean;
  updated_at: string | null;
  updated_by: string | null;
}

export interface LiveMonitorAdminData {
  backgrounds: LiveBackgroundItem[];
  settings: Record<string, LiveMonitorSettingRow>;
}

const ALLOWED_SCOPES = new Set(['global', '1', '2', '3', '4', '5']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_PRESET_URLS = new Set([
  '/images/arena-stage-emerald-gold.jpg',
  '/images/training-arena-stage.webp',
  '/herbstmeister-monitor.webp',
]);
const MAX_FILE_BYTES = 1_500_000; // 1,5 MB serverseitige Obergrenze

async function requireAdminSession() {
  const session = await getSessionAction();
  if (!session || session.role !== 'admin') {
    throw new Error('Keine Admin-Berechtigung.');
  }
  return session;
}

export async function ensureLiveBackgroundTables() {
  await sql`
    CREATE TABLE IF NOT EXISTS live_backgrounds (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
      name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      data BYTEA NOT NULL,
      uploaded_by TEXT
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS live_monitor_settings (
      scope TEXT PRIMARY KEY CHECK (scope = 'global' OR scope ~ '^[0-9]{1,2}$'),
      background_id UUID REFERENCES live_backgrounds(id) ON DELETE SET NULL,
      preset_url TEXT,
      use_default BOOLEAN NOT NULL DEFAULT false,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
      updated_by TEXT
    )
  `;
  // Sicherstellen, dass preset_url auch existiert, falls die Tabelle ohne diese Spalte angelegt wurde
  await sql`
    ALTER TABLE live_monitor_settings
    ADD COLUMN IF NOT EXISTS preset_url TEXT
  `;
}

export async function getLiveMonitorAdminDataAction(): Promise<{
  success: boolean;
  data?: LiveMonitorAdminData;
  error?: string;
}> {
  try {
    await requireAdminSession();
    await ensureLiveBackgroundTables();

    const [bgRows, settingRows] = await Promise.all([
      sql`
        SELECT id, name, mime_type, size_bytes, created_at, uploaded_by
        FROM live_backgrounds
        ORDER BY created_at DESC
      `,
      sql`
        SELECT scope, background_id, preset_url, use_default, updated_at, updated_by
        FROM live_monitor_settings
      `,
    ]);

    const backgrounds: LiveBackgroundItem[] = bgRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      mime_type: String(r.mime_type),
      size_bytes: Number(r.size_bytes),
      created_at: r.created_at ? new Date(r.created_at as string).toISOString() : '',
      uploaded_by: r.uploaded_by ? String(r.uploaded_by) : null,
      url: `/api/live/background/image/${String(r.id)}`,
    }));

    const settings: Record<string, LiveMonitorSettingRow> = {};
    for (const r of settingRows) {
      const scope = String(r.scope);
      settings[scope] = {
        scope,
        background_id: r.background_id ? String(r.background_id) : null,
        preset_url: r.preset_url ? String(r.preset_url) : null,
        use_default: Boolean(r.use_default),
        updated_at: r.updated_at ? new Date(r.updated_at as string).toISOString() : null,
        updated_by: r.updated_by ? String(r.updated_by) : null,
      };
    }

    return { success: true, data: { backgrounds, settings } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Fehler beim Laden der Monitor-Einstellungen.',
    };
  }
}

export async function uploadLiveBackgroundAction(formData: FormData): Promise<{
  success: boolean;
  item?: LiveBackgroundItem;
  error?: string;
}> {
  try {
    const session = await requireAdminSession();
    await ensureLiveBackgroundTables();

    const file = formData.get('file');
    const customName = String(formData.get('name') || '').trim();

    if (!(file instanceof File)) {
      return { success: false, error: 'Bitte eine Bilddatei auswählen.' };
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return { success: false, error: 'Nur JPG, PNG oder WebP sind erlaubt.' };
    }
    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return {
        success: false,
        error: 'Die Datei darf maximal 1,5 MB groß sein (wird automatisch komprimiert).',
      };
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const cleanName = (customName || file.name || 'Hintergrund')
      .replace(/\.[^.]+$/, '')
      .slice(0, 80);

    const inserted = await sql`
      INSERT INTO live_backgrounds (name, mime_type, size_bytes, data, uploaded_by)
      VALUES (${cleanName}, ${file.type}, ${buffer.length}, ${buffer}, ${session.name})
      RETURNING id, name, mime_type, size_bytes, created_at, uploaded_by
    `;

    const row = inserted[0];
    revalidatePath('/verwaltung/live-monitor');

    return {
      success: true,
      item: {
        id: String(row.id),
        name: String(row.name),
        mime_type: String(row.mime_type),
        size_bytes: Number(row.size_bytes),
        created_at: row.created_at ? new Date(row.created_at as string).toISOString() : '',
        uploaded_by: row.uploaded_by ? String(row.uploaded_by) : null,
        url: `/api/live/background/image/${String(row.id)}`,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Upload fehlgeschlagen.',
    };
  }
}

export async function setLiveMonitorBackgroundAction(params: {
  scope: string;
  mode: 'upload' | 'preset' | 'default' | 'inherit';
  backgroundId?: string | null;
  presetUrl?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireAdminSession();
    await ensureLiveBackgroundTables();

    const scope = (params.scope || '').trim();
    if (!ALLOWED_SCOPES.has(scope)) {
      return { success: false, error: 'Ungültiges Ziel (Global oder Board 1–5).' };
    }

    if (params.mode === 'inherit') {
      if (scope === 'global') {
        await sql`
          INSERT INTO live_monitor_settings (scope, background_id, preset_url, use_default, updated_at, updated_by)
          VALUES ('global', NULL, NULL, false, timezone('utc'::text, now()), ${session.name})
          ON CONFLICT (scope) DO UPDATE
          SET background_id = NULL, preset_url = NULL, use_default = false,
              updated_at = timezone('utc'::text, now()), updated_by = ${session.name}
        `;
      } else {
        await sql`DELETE FROM live_monitor_settings WHERE scope = ${scope}`;
      }
    } else if (params.mode === 'default') {
      if (scope === 'global') {
        await sql`
          INSERT INTO live_monitor_settings (scope, background_id, preset_url, use_default, updated_at, updated_by)
          VALUES ('global', NULL, NULL, false, timezone('utc'::text, now()), ${session.name})
          ON CONFLICT (scope) DO UPDATE
          SET background_id = NULL, preset_url = NULL, use_default = false,
              updated_at = timezone('utc'::text, now()), updated_by = ${session.name}
        `;
      } else {
        await sql`
          INSERT INTO live_monitor_settings (scope, background_id, preset_url, use_default, updated_at, updated_by)
          VALUES (${scope}, NULL, NULL, true, timezone('utc'::text, now()), ${session.name})
          ON CONFLICT (scope) DO UPDATE
          SET background_id = NULL, preset_url = NULL, use_default = true,
              updated_at = timezone('utc'::text, now()), updated_by = ${session.name}
        `;
      }
    } else if (params.mode === 'preset') {
      const presetUrl = (params.presetUrl || '').trim();
      if (!ALLOWED_PRESET_URLS.has(presetUrl)) {
        return { success: false, error: 'Ungültige Vorlage ausgewählt.' };
      }
      await sql`
        INSERT INTO live_monitor_settings (scope, background_id, preset_url, use_default, updated_at, updated_by)
        VALUES (${scope}, NULL, ${presetUrl}, false, timezone('utc'::text, now()), ${session.name})
        ON CONFLICT (scope) DO UPDATE
        SET background_id = NULL, preset_url = ${presetUrl}, use_default = false,
            updated_at = timezone('utc'::text, now()), updated_by = ${session.name}
      `;
    } else if (params.mode === 'upload') {
      const bgId = (params.backgroundId || '').trim();
      if (!/^[0-9a-f-]{36}$/i.test(bgId)) {
        return { success: false, error: 'Ungültige Bild-ID.' };
      }
      await sql`
        INSERT INTO live_monitor_settings (scope, background_id, preset_url, use_default, updated_at, updated_by)
        VALUES (${scope}, ${bgId}::uuid, NULL, false, timezone('utc'::text, now()), ${session.name})
        ON CONFLICT (scope) DO UPDATE
        SET background_id = ${bgId}::uuid, preset_url = NULL, use_default = false,
            updated_at = timezone('utc'::text, now()), updated_by = ${session.name}
      `;
    }

    revalidatePath('/verwaltung/live-monitor');
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Speichern fehlgeschlagen.',
    };
  }
}

export async function deleteLiveBackgroundAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireAdminSession();
    await ensureLiveBackgroundTables();

    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return { success: false, error: 'Ungültige Bild-ID.' };
    }

    await sql`DELETE FROM live_backgrounds WHERE id = ${id}::uuid`;
    revalidatePath('/verwaltung/live-monitor');
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Löschen fehlgeschlagen.',
    };
  }
}
