'use client';

import React, { useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Monitor,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteLiveBackgroundAction,
  getLiveMonitorAdminDataAction,
  LiveMonitorAdminData,
  setLiveMonitorBackgroundAction,
  uploadLiveBackgroundAction,
} from './actions';

const SCOPES: { id: string; label: string; isGlobal?: boolean }[] = [
  { id: 'global', label: 'Alle Monitore (Global)', isGlobal: true },
  { id: '1', label: 'Board 1' },
  { id: '2', label: 'Board 2' },
  { id: '3', label: 'Board 3' },
  { id: '4', label: 'Board 4' },
  { id: '5', label: 'Board 5' },
];

const BUILTIN_PRESETS = [
  {
    url: '/herbstmeister-monitor.webp',
    name: 'Herbstmeister-Grafik',
    desc: 'Vollbild-Vereinsgrafik (BBDV 2. Kreisklasse 7) für den Wartebildschirm.',
  },
  {
    url: '/images/arena-stage-emerald-gold.jpg',
    name: 'Lions Arena (Emerald Gold)',
    desc: 'Stimmungsvoller Arena-Hintergrund für den Standby-Modus.',
  },
  {
    url: '/images/training-arena-stage.webp',
    name: 'Training Arena Stage',
    desc: 'Dunkler Arena-Hintergrund für den Wartebildschirm.',
  },
];

/**
 * Skaliert ein hochgeladenes Bild im Browser auf maximal 1920x1080 (Full-HD)
 * und komprimiert es als JPEG (~200–450 KB), damit es auf Fire TV Sticks schnell lädt.
 */
async function compressImageForTv(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const maxW = 1920;
  const maxH = 1080;
  const ratio = Math.min(1, maxW / bitmap.width, maxH / bitmap.height);
  const targetW = Math.max(1, Math.round(bitmap.width * ratio));
  const targetH = Math.max(1, Math.round(bitmap.height * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.fillStyle = '#040711';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(bitmap, 0, 0, targetW, targetH);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.84)
  );
  if (!blob) return file;

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'hintergrund';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function LiveMonitorAdminClient({
  initialData,
  initialError,
}: {
  initialData: LiveMonitorAdminData;
  initialError?: string | null;
}) {
  const [data, setData] = useState<LiveMonitorAdminData>(initialData);
  const [selectedScope, setSelectedScope] = useState<string>('global');
  const [uploadName, setUploadName] = useState<string>('');
  const [applyImmediately, setApplyImmediately] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<{ text: string; type: 'success' | 'error' } | null>(
    initialError ? { text: initialError, type: 'error' } : null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshData = async () => {
    const res = await getLiveMonitorAdminDataAction();
    if (res.success && res.data) {
      setData(res.data);
    }
  };

  const getSettingUrl = (scope: string): {
    url: string | null;
    badge: string;
    activeUploadId: string | null;
    activePresetUrl: string | null;
    isInheriting: boolean;
    isExplicitDefault: boolean;
  } => {
    const row = data.settings[scope];
    const globalRow = data.settings['global'];

    const resolve = (r?: typeof row) => {
      if (!r) return { url: null, bgId: null, preset: null };
      if (r.background_id) {
        return {
          url: `/api/live/background/image/${r.background_id}`,
          bgId: r.background_id,
          preset: null,
        };
      }
      if (r.preset_url) {
        return { url: r.preset_url, bgId: null, preset: r.preset_url };
      }
      return { url: null, bgId: null, preset: null };
    };

    if (scope === 'global') {
      const g = resolve(globalRow);
      return {
        url: g.url,
        badge: g.url ? 'Aktiv (Global)' : 'Standard',
        activeUploadId: g.bgId,
        activePresetUrl: g.preset,
        isInheriting: false,
        isExplicitDefault: !g.url,
      };
    }

    if (row?.use_default) {
      return {
        url: null,
        badge: 'Standard (fix)',
        activeUploadId: null,
        activePresetUrl: null,
        isInheriting: false,
        isExplicitDefault: true,
      };
    }

    const own = resolve(row);
    if (own.url) {
      return {
        url: own.url,
        badge: 'Eigenes Bild',
        activeUploadId: own.bgId,
        activePresetUrl: own.preset,
        isInheriting: false,
        isExplicitDefault: false,
      };
    }

    const g = resolve(globalRow);
    return {
      url: g.url,
      badge: g.url ? 'Übernimmt Global' : 'Standard',
      activeUploadId: null,
      activePresetUrl: null,
      isInheriting: true,
      isExplicitDefault: false,
    };
  };

  const activeInfo = getSettingUrl(selectedScope);
  const scopeLabel =
    selectedScope === 'global' ? 'alle Monitore (Global)' : `Board ${selectedScope}`;

  const handleApply = (params: {
    mode: 'upload' | 'preset' | 'default' | 'inherit';
    backgroundId?: string | null;
    presetUrl?: string | null;
    successText: string;
  }) => {
    setStatus(null);
    startTransition(async () => {
      const res = await setLiveMonitorBackgroundAction({
        scope: selectedScope,
        mode: params.mode,
        backgroundId: params.backgroundId,
        presetUrl: params.presetUrl,
      });
      if (res.success) {
        await refreshData();
        setStatus({ text: params.successText, type: 'success' });
      } else {
        setStatus({ text: res.error || 'Speichern fehlgeschlagen.', type: 'error' });
      }
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    setIsUploading(true);
    setStatus(null);
    try {
      const optimized = await compressImageForTv(rawFile);
      const formData = new FormData();
      formData.append('file', optimized);
      formData.append('name', uploadName.trim() || rawFile.name);

      const uploadRes = await uploadLiveBackgroundAction(formData);
      if (!uploadRes.success || !uploadRes.item) {
        setStatus({ text: uploadRes.error || 'Upload fehlgeschlagen.', type: 'error' });
        return;
      }

      if (applyImmediately) {
        const setRes = await setLiveMonitorBackgroundAction({
          scope: selectedScope,
          mode: 'upload',
          backgroundId: uploadRes.item.id,
        });
        if (!setRes.success) {
          setStatus({
            text: `Hochgeladen, aber Aktivierung fehlgeschlagen: ${setRes.error}`,
            type: 'error',
          });
          await refreshData();
          return;
        }
      }

      await refreshData();
      setUploadName('');
      setStatus({
        text: applyImmediately
          ? `✅ „${uploadRes.item.name}“ hochgeladen (${formatBytes(uploadRes.item.size_bytes)}) und sofort für ${scopeLabel} aktiviert.`
          : `✅ „${uploadRes.item.name}“ (${formatBytes(uploadRes.item.size_bytes)}) zur Galerie hinzugefügt.`,
        type: 'success',
      });
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Bild konnte nicht verarbeitet werden.',
        type: 'error',
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = (id: string, name: string) => {
    if (!window.confirm(`Hintergrund „${name}“ wirklich dauerhaft löschen?`)) return;
    setStatus(null);
    startTransition(async () => {
      const res = await deleteLiveBackgroundAction(id);
      if (res.success) {
        await refreshData();
        setStatus({ text: `🗑️ „${name}“ wurde gelöscht.`, type: 'success' });
      } else {
        setStatus({ text: res.error || 'Löschen fehlgeschlagen.', type: 'error' });
      }
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn py-2">
      {/* Header */}
      <section className="r3-page-title !mb-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/verwaltung"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-emerald-300 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Zurück zur Verwaltung</span>
            </Link>
            <span className="text-slate-600">·</span>
            <span className="r3-pill r3-pill-gold">ADMIN · LIVE-MONITOR</span>
          </div>
          <h1>Live-Monitor Wartebildschirm</h1>
          <p>
            Steuere das Hintergrundbild für den <strong>„Warte auf Spielbeginn“</strong>-Bildschirm (Standby) global für alle TV-Monitore oder individuell pro Board (1–5). Alle Spiel-Hintergründe bleiben unverändert fest verankert.
          </p>
        </div>

        <Link
          href={selectedScope === 'global' ? '/board/1' : `/board/${selectedScope}`}
          target="_blank"
          className="r3-btn-primary inline-flex items-center gap-2"
        >
          <Monitor size={16} />
          <span>{selectedScope === 'global' ? 'Board 1 öffnen' : `Board ${selectedScope} öffnen`}</span>
          <ExternalLink size={14} />
        </Link>
      </section>

      {status && (
        <div
          className={`p-4 rounded-xl border text-sm font-semibold ${
            status.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-red-500/15 border-red-500/40 text-red-300'
          }`}
        >
          {status.text}
        </div>
      )}

      {/* 1. Ziel-Auswahl: Global oder einzelnes Board */}
      <section className="r3-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-200">
            1. Ziel-Monitor wählen
          </h2>
          <span className="text-xs text-slate-400">
            Einzelne Boards überschreiben die globale Einstellung.
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {SCOPES.map((s) => {
            const info = getSettingUrl(s.id);
            const isSelected = selectedScope === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedScope(s.id)}
                className={`min-h-[60px] px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-emerald-600/20 border-emerald-400 text-white shadow-[0_0_20px_rgba(16,185,129,0.22)]'
                    : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold">
                  {s.isGlobal ? <Globe size={14} className="text-emerald-400" /> : <Monitor size={14} className="text-cyan-400" />}
                  <span className="truncate">{s.label}</span>
                </div>
                <span
                  className={`text-[11px] font-mono mt-1 truncate ${
                    info.badge === 'Eigenes Bild' || info.badge === 'Aktiv (Global)'
                      ? 'text-emerald-300'
                      : 'text-slate-400'
                  }`}
                >
                  {info.badge}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Live-Vorschau + Upload */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Aktive Vorschau */}
        <section className="lg:col-span-7 r3-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-white">
                2. Aktive Vorschau · {selectedScope === 'global' ? 'Global' : `Board ${selectedScope}`}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Status: <strong className="text-emerald-300">{activeInfo.badge}</strong> · Gilt ausschließlich für „Warte auf Spielbeginn“ (Standby)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedScope !== 'global' && !activeInfo.isInheriting && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    handleApply({
                      mode: 'inherit',
                      successText: `✅ Board ${selectedScope} übernimmt ab sofort wieder die globale Einstellung.`,
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Global übernehmen
                </button>
              )}
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  handleApply({
                    mode: 'default',
                    successText: `✅ Standard-Hintergrund für ${scopeLabel} wiederhergestellt.`,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw size={13} />
                <span>Standard wiederherstellen</span>
              </button>
            </div>
          </div>

          <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-white/15 bg-[#040711] shadow-inner">
            {activeInfo.url ? (
              <img
                src={activeInfo.url}
                alt="Aktives Standby-Hintergrundbild"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[radial-gradient(ellipse_at_center,rgba(6,182,212,0.16),#040711_70%)]">
                <img
                  src="/logo.png"
                  alt="Lions Weyhausen Standard-Wartescreen"
                  className="h-28 sm:h-36 object-contain drop-shadow-[0_0_30px_rgba(6,182,212,0.55)]"
                />
                <div className="mt-3 text-xs sm:text-sm font-mono font-black tracking-widest text-cyan-300">
                  {selectedScope === 'global'
                    ? 'Warte auf Spielbeginn am Board...'
                    : `Warte auf Spielbeginn am Board ${selectedScope}...`}
                </div>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35 pointer-events-none" />
            <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/70 border border-emerald-400/50 text-xs font-mono font-bold text-emerald-300">
              {selectedScope === 'global' ? 'ALLE BOARDS · STANDBY' : `BOARD ${selectedScope} · STANDBY`}
            </div>
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-slate-200">
              <span className="font-semibold drop-shadow">
                {activeInfo.url ? 'Eigenes Standby-Bild aktiv' : 'Standard Lions-Wartebildschirm aktiv'}
              </span>
              <span className="font-mono text-[11px] text-slate-300">
                Alle Spiel-Hintergründe bleiben unverändert
              </span>
            </div>
          </div>
        </section>

        {/* Neues Bild hochladen */}
        <section className="lg:col-span-5 r3-card p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <Upload size={16} className="text-emerald-400" />
              <span>Neues Hintergrundbild hochladen</span>
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Ideal sind Bilder im <strong>16:9-Querformat</strong> (JPG, PNG oder WebP). Beim Hochladen wird das Bild automatisch auf Full-HD (1920×1080) für deine Fire TV Sticks optimiert.
            </p>

            <div className="space-y-2 pt-1">
              <label className="block text-xs font-bold text-slate-300">
                Bezeichnung (optional)
              </label>
              <input
                type="text"
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                placeholder="z. B. Weihnachtsfeier 2026, Spieltag 9..."
                maxLength={80}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={applyImmediately}
                onChange={(e) => setApplyImmediately(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-500"
              />
              <span>Sofort auf <strong>{scopeLabel}</strong> anwenden</span>
            </label>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isUploading || isPending}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/60 text-white font-black text-sm transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Upload size={18} />
              <span>{isUploading ? 'Optimiere & lade hoch...' : 'Bild auswählen & hochladen'}</span>
            </button>
          </div>
        </section>
      </div>

      {/* 3. Galerie: Eigene Uploads */}
      <section className="r3-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
            <ImageIcon size={16} className="text-emerald-400" />
            <span>Eigene hochgeladene Hintergründe ({data.backgrounds.length})</span>
          </h2>
        </div>

        {data.backgrounds.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-950/60 border border-dashed border-white/15 text-center text-xs text-slate-400">
            Noch keine eigenen Hintergründe hochgeladen. Lade oben ein Bild hoch, um es hier jederzeit mit einem Klick auf beliebige Monitore anzuwenden.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.backgrounds.map((bg) => {
              const isActive = activeInfo.activeUploadId === bg.id;
              return (
                <div
                  key={bg.id}
                  className={`rounded-2xl overflow-hidden border transition-all bg-slate-950/70 flex flex-col ${
                    isActive
                      ? 'border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.2)]'
                      : 'border-white/10'
                  }`}
                >
                  <div className="relative aspect-video bg-black">
                    <img
                      src={bg.url}
                      alt={bg.name}
                      className="w-full h-full object-cover"
                    />
                    {isActive && (
                      <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-black flex items-center gap-1 shadow">
                        <Check size={12} /> Aktiv
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-white truncate">{bg.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {formatBytes(bg.size_bytes)}
                        {bg.uploaded_by ? ` · ${bg.uploaded_by}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleApply({
                            mode: 'upload',
                            backgroundId: bg.id,
                            successText: `✅ „${bg.name}“ auf ${scopeLabel} angewendet.`,
                          })
                        }
                        className={`flex-1 min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer disabled:opacity-50 ${
                          isActive
                            ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                            : 'bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/50 text-white'
                        }`}
                      >
                        {isActive ? 'Aktiv ausgewählt' : 'Anwenden'}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(bg.id, bg.name)}
                        title="Hintergrund löschen"
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/35 border border-red-500/50 text-red-300 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Integrierte Lions-Vorlagen */}
      <section className="r3-card p-5 space-y-4">
        <h2 className="text-sm font-black uppercase tracking-wider text-white">
          Integrierte Vereins-Vorlagen
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {BUILTIN_PRESETS.map((preset) => {
            const isActive = activeInfo.activePresetUrl === preset.url;
            return (
              <div
                key={preset.url}
                className={`rounded-2xl overflow-hidden border transition-all bg-slate-950/70 flex flex-col ${
                  isActive
                    ? 'border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.2)]'
                    : 'border-white/10'
                }`}
              >
                <div className="relative aspect-video bg-black">
                  <img
                    src={preset.url}
                    alt={preset.name}
                    className="w-full h-full object-cover"
                  />
                  {isActive && (
                    <span className="absolute top-2 right-2 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-black flex items-center gap-1 shadow">
                      <Check size={12} /> Aktiv
                    </span>
                  )}
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">{preset.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{preset.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      handleApply({
                        mode: 'preset',
                        presetUrl: preset.url,
                        successText: `✅ Vorlage „${preset.name}“ auf ${scopeLabel} angewendet.`,
                      })
                    }
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer disabled:opacity-50 ${
                      isActive
                        ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                        : 'bg-slate-800 hover:bg-emerald-600 border border-white/15 text-white'
                    }`}
                  >
                    {isActive ? 'Aktiv ausgewählt' : 'Vorlage anwenden'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
