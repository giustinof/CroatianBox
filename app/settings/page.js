'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  KeyRound,
  Download,
  Upload,
  Bell,
  CheckCircle2,
  Sliders,
  Sparkles,
  Smartphone,
  Copy,
  Flame,
  Pin,
  ExternalLink,
} from 'lucide-react';
import { db, exportDatabaseJSON, importDatabaseJSON, getTodayKey } from '@/lib/db';
import {
  isNativeAndroidApp,
  syncXiaomiNativeWidget,
  updateXiaomiDynamicIsland,
} from '@/lib/nativeBridge';
import {
  NOTIFICATION_CATEGORIES,
  DUBRO_NOTIFICATIONS_POOL,
  pickDubroNotification,
} from '@/lib/notificationsData';
import { playCorrectSound, playErrorSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

export default function SettingsPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const todayActivity = useLiveQuery(() => (db ? db.daily_activity.get(getTodayKey()) : null), []);
  const fileInputRef = useRef(null);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [previewPush, setPreviewPush] = useState(null);
  const [widgetPreviewMood, setWidgetPreviewMood] = useState('angry'); // 'angry' | 'sunglasses'
  const [originUrl, setOriginUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOriginUrl(window.location.origin);
    }
    setPreviewPush(pickDubroNotification({ category: 'passive_aggressive', streak: 7 }));
  }, []);

  const streak = profile?.streak || 1;
  const xp = profile?.xp || 0;
  const todayMins = Math.round(
    (todayActivity?.readingMins || 0) +
      (todayActivity?.roleplayMins || 0) +
      (todayActivity?.drillMins || 0)
  );

  const liveWidgetUrl = `${originUrl || ''}/widget`;
  const svgCardWidgetUrl = `${originUrl || ''}/api/widget?streak=${streak}&xp=${xp}&mins=${todayMins}`;
  const kwgtJsonUrl = `${originUrl || ''}/api/widget?format=json&streak=${streak}&xp=${xp}&mins=${todayMins}`;

  const copyText = async (txt, label) => {
    playPopSound();
    try {
      await navigator.clipboard.writeText(txt);
      playCorrectSound();
      setStatusMsg(`${label} copiato negli appunti!`);
    } catch {
      setStatusMsg(txt);
    }
  };

  const enableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setStatusMsg('Notifiche Web non supportate su questo browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      await db.profile.update('main', {
        notificationsEnabled: true,
        stalkerMode: true,
      });
      playCorrectSound();
      const firstNotif = pickDubroNotification({
        category: 'passive_aggressive',
        streak,
      });
      setPreviewPush(firstNotif);
      setStatusMsg('Notifiche di Dubro attivate! Guarda la tendina notifiche.');
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        reg.active?.postMessage({
          type: 'SHOW_DUBRO_NOTIFICATION',
          notification: firstNotif,
        });
      }
    } else {
      setStatusMsg('Permesso notifiche negato dal browser.');
    }
  };

  const triggerCategoryNotification = async (categoryId) => {
    playPopSound();
    const chosen = pickDubroNotification({
      category: categoryId,
      streak,
    });
    setPreviewPush(chosen);

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission !== 'granted') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setStatusMsg('Anteprima mostrata qui sotto (abilita i permessi per riceverla anche su Android/HyperOS!).');
          return;
        }
        await db.profile.update('main', { notificationsEnabled: true });
      }

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        reg.active?.postMessage({
          type: 'SHOW_DUBRO_NOTIFICATION',
          notification: chosen,
        });
        playCorrectSound();
        setStatusMsg('Notifica reale inviata con la faccia di Dubro!');
      }
    }
  };

  const togglePinnedStreakBar = async () => {
    if (!db || !profile) return;
    playPopSound();
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission !== 'granted') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setStatusMsg('Concedi il permesso notifiche per fissare la barra Streak su Xiaomi HyperOS.');
        return;
      }
    }
    const next = !profile.pinnedStreakBar;
    await db.profile.update('main', {
      pinnedStreakBar: next,
      notificationsEnabled: true,
    });
    if (next && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      reg.active?.postMessage({
        type: 'UPDATE_PINNED_STREAK_BAR',
        streak,
        todayMins,
      });
      playCorrectSound();
      setStatusMsg('Barra Streak Fissa attivata nella tendina e Lockscreen del tuo Xiaomi!');
    } else {
      setStatusMsg('Barra Streak Fissa disattivata.');
    }
  };

  const saveCustomKey = async (e) => {
    e.preventDefault();
    if (!db) return;
    await db.profile.update('main', { customApiKey: apiKeyInput.trim() });
    playCorrectSound();
    setStatusMsg('Chiave Gemini salvata localmente in IndexedDB!');
    setApiKeyInput('');
  };

  const clearCustomKey = async () => {
    if (!db) return;
    await db.profile.update('main', { customApiKey: '' });
    playPopSound();
    setStatusMsg('Chiave locale rimossa.');
  };

  const handleExportBackup = async () => {
    playPopSound();
    const json = await exportDatabaseJSON();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `croatianbox-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    playCorrectSound();
    setStatusMsg('Backup JSON scaricato con successo!');
  };

  const handleImportBackup = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importDatabaseJSON(text);
      playCorrectSound();
      setStatusMsg('Progresso ripristinato al 100%!');
    } catch (err) {
      playErrorSound();
      setStatusMsg(`Errore importazione: ${err.message}`);
    }
  };

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="card-surface p-4 flex items-center gap-3">
        <DubroMascot mood="angry" size={76} />
        <div className="min-w-0 flex-1">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FF5A36] text-white text-[10px] font-black uppercase">
            Xiaomi 17T Pro · Notifiche & Backup
          </span>
          <h1 className="text-lg font-black leading-tight mt-1">
            Dubro Stalker, Widget Streak & Impostazioni
          </h1>
          <p className="text-xs font-bold text-slate-500 mt-0.5">
            Configura le notifiche passivo-aggressive alla Duolingo e aggiungi il Widget Streak sulla Home del tuo Xiaomi!
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-[#D7FFB8] dark:bg-[#58CC02]/20 border-2 border-[#58CC02] text-xs font-black flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#58CC02] shrink-0" />
          <span className="break-words min-w-0">{statusMsg}</span>
        </div>
      )}

      {/* =====================================================================
          1. XIAOMI 17T PRO (HYPEROS) HOME STREAK WIDGET STUDIO
         ===================================================================== */}
      <section className="card-surface p-4 space-y-4 border-2 border-[#FF5A36]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-sm flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#FF5A36] shrink-0" />
            Widget Streak per Xiaomi 17T Pro (HyperOS)
          </h2>
          <span className="stat-pill text-[#FF5A36]">4x2 / 2x2</span>
        </div>

        {/* Interactive Live Widget Preview inside Settings */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-black text-slate-400">
            <span>ANTEPRIMA WIDGET HOME XIAOMI:</span>
            <div className="flex gap-1">
              <button
                onClick={() => {
                  playPopSound();
                  setWidgetPreviewMood('angry');
                }}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                  widgetPreviewMood === 'angry'
                    ? 'bg-[#FF4B4B] text-white'
                    : 'bg-slate-200 dark:bg-slate-800'
                }`}
              >
                😡 A Rischio
              </button>
              <button
                onClick={() => {
                  playPopSound();
                  setWidgetPreviewMood('sunglasses');
                }}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                  widgetPreviewMood === 'sunglasses'
                    ? 'bg-[#00C4B4] text-white'
                    : 'bg-slate-200 dark:bg-slate-800'
                }`}
              >
                😎 Serie Salva
              </button>
            </div>
          </div>

          <div
            className={`rounded-3xl p-4 text-white shadow-lg flex items-center gap-3.5 bg-gradient-to-br ${
              widgetPreviewMood === 'angry'
                ? 'from-[#FF4B4B] to-[#991B1B]'
                : 'from-[#00C4B4] to-[#028090]'
            }`}
          >
            <DubroMascot mood={widgetPreviewMood} size={78} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-black flex items-center gap-1">
                  <Flame className="w-6 h-6 text-[#FFC800] fill-[#FFC800]" />
                  {streak} {streak === 1 ? 'Giorno' : 'Giorni'}
                </span>
                <span className="text-[10px] font-black bg-black/25 px-2 py-0.5 rounded-full text-[#FFC800]">
                  {xp} XP
                </span>
              </div>
              <p className="text-xs font-extrabold leading-snug">
                {widgetPreviewMood === 'angry'
                  ? 'Dubro ti fissa. Fai 2 min ORA o la fiamma muore!'
                  : 'Svaka čast! Oggi la tua fiamma è al sicuro!'}
              </p>
              <div className="h-2.5 rounded-full bg-black/25 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    widgetPreviewMood === 'angry' ? 'w-1/6 bg-[#FFC800]' : 'w-full bg-[#58CC02]'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Native APK Proprietary Widget + HyperOS Dynamic Island + Web Fallbacks */}
        <div className="space-y-2.5 text-xs">
          {/* Method 0: Proprietary Native APK Widget & HyperOS Dynamic Island */}
          <div className="p-3.5 rounded-2xl bg-[#58CC02]/15 border-2 border-[#58CC02] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-[#3B8C00] dark:text-[#58CC02]">
                👑 APK Nativo Xiaomi 17T Pro (Widget Proprietario + Dynamic Island)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#58CC02] text-white text-[10px] font-black">
                {isNativeAndroidApp() ? 'APK ATTIVO' : 'PRONTO IN /android'}
              </span>
            </div>
            <p className="font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
              Installando l’<strong>APK Nativo CroatianBox</strong> (generato automaticamente su GitHub Actions o con <code>npm run apk:sync</code>), hai direttamente nel menu Widget di <strong>HyperOS</strong> il <strong>Widget Proprietario "CroatianBox Streak"</strong> (zero app esterne!) + la <strong>Dynamic Island (Active Capsule HyperOS)</strong> durante i Podcast!
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={async () => {
                  playPopSound();
                  const ok = await syncXiaomiNativeWidget({
                    streak,
                    xp,
                    todayMins,
                    cefr: profile?.cefr || 'A0',
                    mood: todayMins >= 5 ? 'sunglasses' : 'angry',
                    quote:
                      todayMins >= 5
                        ? 'Svaka čast! Fiamma salva!'
                        : 'Dubro ti fissa! Salva la serie!',
                  });
                  setStatusMsg(
                    ok
                      ? 'Widget Proprietario Xiaomi aggiornato in tempo reale!'
                      : 'Quando apri questa schermata dall’APK installato sullo Xiaomi 17T Pro, aggiorna istantaneamente il Widget Nativo!'
                  );
                }}
                className="btn-green min-h-[40px] py-2 text-[11px]"
              >
                🔄 Sync Widget APK
              </button>
              <button
                onClick={async () => {
                  playPopSound();
                  const ok = await updateXiaomiDynamicIsland({
                    title: `🔥 ${streak} Giorni · CroatianBox`,
                    subtitle: 'Podcast & Streak attiva su HyperOS Capsule',
                    progress: Math.max(5, todayMins),
                    maxProgress: 35,
                    isPlaying: true,
                    mood: 'sunglasses',
                  });
                  setStatusMsg(
                    ok
                      ? 'Capsula Dynamic Island HyperOS attivata!'
                      : 'Test Dynamic Island pronto (attivo nativamente dentro l’APK su Xiaomi HyperOS)!'
                  );
                }}
                className="btn-sky min-h-[40px] py-2 text-[11px]"
              >
                💊 Test Dynamic Island
              </button>
            </div>
          </div>

          {/* Method A: True 4x2 Live Web Widget on HyperOS Home (if using PWA without APK) */}
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/90 space-y-2">
            <span className="font-black text-[#00A896] block">
              🅰️ Metodo Consigliato (Vero Widget 4x2 sulla Home Xiaomi):
            </span>
            <p className="font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
              1. Scarica gratis dal Play Store <strong>"Web Widget"</strong> (o <strong>"Widgetify"</strong>).<br />
              2. Pizzica la Home del tuo <strong>Xiaomi 17T Pro</strong> → <em>Widget</em> → trascina Web Widget 4x2 sulla Home.<br />
              3. Incolla questo link dedicato (è sincronizzato con la tua streak e cambia faccia da solo durante la giornata!):
            </p>
            <div className="flex gap-1.5">
              <button
                onClick={() => copyText(liveWidgetUrl, 'URL Widget Live')}
                className="flex-1 btn-adriatic min-h-[40px] py-2 text-xs"
              >
                <Copy className="w-3.5 h-3.5" /> Copia URL Widget
              </button>
              <Link
                href="/widget"
                className="btn-neutral min-h-[40px] py-2 px-3 text-xs"
                title="Apri vista widget"
              >
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Method B: Zero Extra Apps — HyperOS Lockscreen Pinned Streak Bar + Home Shortcut */}
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/90 space-y-2">
            <span className="font-black text-[#FF5A36] block">
              🅱️ Metodo Zero App Esterne (Lockscreen Xiaomi + Scorciatoia Home):
            </span>
            <p className="font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
              • Attiva qui sotto la <strong>Barra Streak Fissa</strong>: resta sempre visibile sulla Lockscreen e tendina HyperOS con la faccia di Dubro!<br />
              • Inoltre, dopo aver installato la PWA su Chrome (<em>Aggiungi a schermata Home</em>), tieni premuta l’icona CroatianBox sul tuo Xiaomi 17T Pro e trascina fuori il pulsante <strong>"🔥 Salva la Streak Ora"</strong>!
            </p>
            <button
              onClick={togglePinnedStreakBar}
              className={`w-full min-h-[42px] py-2 text-xs ${
                profile?.pinnedStreakBar ? 'btn-green' : 'btn-flame'
              }`}
            >
              <Pin className="w-4 h-4" />
              {profile?.pinnedStreakBar
                ? 'Barra Streak Fissa su Xiaomi: ATTIVA ✓'
                : 'Fissa Barra Streak Live su Lockscreen Xiaomi'}
            </button>
          </div>

          {/* Method C: For KWGT Pro Power Users on Xiaomi */}
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/90 space-y-2">
            <span className="font-black text-[#8638BD] dark:text-[#CE82FF] block">
              🅲 Usi KWGT sul tuo Xiaomi 17T Pro?
            </span>
            <p className="font-bold text-slate-600 dark:text-slate-300">
              Abbiamo creato sia la Card Grafica SVG dinamica sia il feed JSON nativo per KWGT:
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => copyText(svgCardWidgetUrl, 'URL Card Grafica Widget')}
                className="btn-neutral min-h-[38px] py-1.5 text-[11px]"
              >
                <Copy className="w-3.5 h-3.5" /> Card SVG
              </button>
              <button
                onClick={() => copyText(kwgtJsonUrl, 'URL JSON KWGT')}
                className="btn-neutral min-h-[38px] py-1.5 text-[11px]"
              >
                <Copy className="w-3.5 h-3.5" /> Feed JSON KWGT
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. PASSIVE-AGGRESSIVE DUOLINGO-STYLE DUBRO NOTIFICATIONS CENTER
         ===================================================================== */}
      <section className="card-surface p-4 space-y-4 border-2 border-[#FFC800]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-sm flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#F59E0B] shrink-0" />
            Notifiche di Dubro ({DUBRO_NOTIFICATIONS_POOL.length} Varianti!)
          </h2>
          <span className="stat-pill text-[#58CC02]">Stile Duo</span>
        </div>

        {/* Live Simulated Android / HyperOS Notification Banner Preview */}
        {previewPush && (
          <div className="p-3.5 rounded-3xl bg-[#0F172A] text-white border-2 border-slate-700 shadow-lg space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
              <span>ANTEPRIMA NOTIFICA HYPEROS · ADESSO</span>
              <span className="text-[#FFC800]">CroatianBox</span>
            </div>
            <div className="flex items-center gap-3">
              <DubroMascot mood={previewPush.mood} size={58} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black leading-snug">{previewPush.title}</p>
                <p className="text-[11px] font-bold text-slate-300 mt-0.5 leading-snug">
                  {previewPush.body}
                </p>
              </div>
            </div>
            <div className="pt-1 flex justify-end">
              <Link
                href={previewPush.url || '/'}
                className="px-3 py-1 rounded-xl bg-[#58CC02] text-white font-black text-[11px]"
              >
                {previewPush.cta} →
              </Link>
            </div>
          </div>
        )}

        {/* Schedule & Stalker Mode Controls */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <span className="text-xs font-extrabold">Orario principale allenamento:</span>
            <input
              type="time"
              value={profile?.dailyReminderTime || '19:00'}
              onChange={(e) => db.profile.update('main', { dailyReminderTime: e.target.value })}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-900 font-black text-xs border border-slate-300 dark:border-slate-700"
            />
          </div>

          <button
            onClick={async () => {
              playPopSound();
              await db.profile.update('main', {
                stalkerMode: profile?.stalkerMode === false,
              });
            }}
            className="w-full p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs font-extrabold"
          >
            <span>🦅 Modalità Stalker (09:30 · 14:30 · Sera · 22:00 SOS)</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                profile?.stalkerMode !== false
                  ? 'bg-[#58CC02] text-white'
                  : 'bg-slate-300 text-slate-700'
              }`}
            >
              {profile?.stalkerMode !== false ? 'ON' : 'OFF'}
            </span>
          </button>

          <button onClick={enableNotifications} className="w-full btn-gold text-xs">
            <Bell className="w-4 h-4" />
            {profile?.notificationsEnabled
              ? 'Notifiche Push Attive ✓ (Tocca per testare)'
              : 'Attiva Notifiche con la Faccia di Dubro'}
          </button>
        </div>

        {/* Test All 5 Categories of Dubro Notifications */}
        <div className="space-y-2">
          <span className="text-[11px] font-black uppercase text-slate-400 block">
            Tocca una categoria per ricevere e vedere una notifica casuale:
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {NOTIFICATION_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => triggerCategoryNotification(cat.id)}
                className="btn-neutral justify-between min-h-[42px] py-2 px-3 text-xs"
              >
                <span className="truncate">{cat.label}</span>
                <span className="text-[10px] font-black text-[#00A896] shrink-0">
                  Prova Push →
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. 1-TAP JSON BACKUP & DEVICE SYNC
         ===================================================================== */}
      <section className="card-surface p-4 space-y-3">
        <h2 className="font-black text-sm flex items-center gap-2">
          <Download className="w-4 h-4 text-[#00C4B4]" /> 1-Tap Backup & Trasferimento PC ↔ Xiaomi
        </h2>
        <p className="text-xs font-bold text-slate-500">
          Esporta o importa tutti i tuoi progressi (26 Unità, Streak, Gemme, Vault SRS e Roleplay).
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={handleExportBackup} className="btn-adriatic text-xs">
            <Download className="w-4 h-4" /> Esporta JSON
          </button>
          <button onClick={() => fileInputRef.current?.click()} className="btn-neutral text-xs">
            <Upload className="w-4 h-4 text-[#00C4B4]" /> Importa JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
        </div>
      </section>

      {/* =====================================================================
          4. VOICE TTS SPEED & GEMINI API FALLBACK
         ===================================================================== */}
      <section className="card-surface p-4 space-y-3">
        <h2 className="font-black text-sm flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#1CB0F6]" /> Velocità Voce Croata (`hr-HR`)
        </h2>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { rate: 0.75, label: '0.75x Lento' },
            { rate: 0.9, label: '0.9x Chiaro' },
            { rate: 1.05, label: '1.05x Nativo' },
          ].map((opt) => (
            <button
              key={opt.rate}
              onClick={async () => {
                playPopSound();
                await db.profile.update('main', { speechRate: opt.rate });
              }}
              className={`py-2.5 rounded-2xl text-xs font-black border-2 border-b-4 ${
                profile?.speechRate === opt.rate
                  ? 'bg-[#1CB0F6] text-white border-[#1180B5]'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className="card-surface p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#F59E0B]" /> Gemini API Key (Opzionale)
          </h2>
          <span className="stat-pill text-[#00A896]">
            {profile?.customApiKey ? 'Locale Attiva' : 'Vercel / Offline'}
          </span>
        </div>

        <form onSubmit={saveCustomKey} className="space-y-2">
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={
              profile?.customApiKey
                ? '•••••••••••••••••••• (Chiave salvata)'
                : 'Incolla AIzaSy... (se non impostata su Vercel)'
            }
            className="duo-input text-xs"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!apiKeyInput.trim()}
              className="flex-1 btn-gold text-xs disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" /> Salva Chiave
            </button>
            {profile?.customApiKey && (
              <button type="button" onClick={clearCustomKey} className="btn-neutral text-xs px-3">
                Rimuovi
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
