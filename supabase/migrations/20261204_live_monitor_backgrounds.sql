-- ============================================================================
-- LIONS WEYHAUSEN 2.0 - MIGRATION: LIVE-MONITOR HINTERGRUNDBILDER
-- ============================================================================
-- Zweck: Admins können das Hintergrundbild der Standard-Live-Monitore
--        (/board/[id]) global oder pro Board (1–5) austauschen.
-- Rein additiv (keine DROP-/ALTER-Befehle auf bestehenden Tabellen).
-- Freigabe: Erteilt von Sebastian am 04.12.2026
-- Zugriff: Nur über die serverseitige DB-Verbindung (RLS ohne Policies ->
--          kein Zugriff über die öffentliche Supabase-REST-API).
-- ============================================================================

CREATE TABLE IF NOT EXISTS live_backgrounds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    data BYTEA NOT NULL,
    uploaded_by TEXT
);

CREATE TABLE IF NOT EXISTS live_monitor_settings (
    -- 'global' oder Board-Nummer als Text ('1'..'5')
    scope TEXT PRIMARY KEY CHECK (scope = 'global' OR scope ~ '^[0-9]{1,2}$'),
    background_id UUID REFERENCES live_backgrounds(id) ON DELETE SET NULL,
    -- Optionaler Pfad zu einer eingebauten Vorlage (z. B. '/herbstmeister-monitor.png')
    preset_url TEXT,
    -- true = für dieses Board bewusst das Standard-Bild nutzen (ignoriert 'global')
    use_default BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by TEXT
);

ALTER TABLE live_backgrounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_monitor_settings ENABLE ROW LEVEL SECURITY;
