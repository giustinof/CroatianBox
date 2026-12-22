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
  Flame,
  Pin,
  Volume2,
  Play,
  Square,
  Stethoscope,
  AlertTriangle,
  Copy,
  RefreshCw,
} from 'lucide-react';
import { db, exportDatabaseJSON, importDatabaseJSON, getTodayKey } from '@/lib/db';
import { testGeminiConnection, resolveEffectiveClientApiKey } from '@/lib/aiClient';
import {
  isNativeAndroidApp,
  isWebNotificationSupported,
  requestNativePushPermission,
  syncXiaomiNativeWidget,
  updateXiaomiDynamicIsland,
  dismissXiaomiDynamicIsland,
  sendNativeDubroNotification,
  setNativePinnedStreakBar,
  scheduleNativeDailyReminders,
  exportNativeBackupFile,
  readNativeAutoBackupFromDevice,
} from '@/lib/nativeBridge';
import {
  NOTIFICATION_CATEGORIES,
  DUBRO_NOTIFICATIONS_POOL,
  pickDubroNotification,
} from '@/lib/notificationsData';
import { speakText } from '@/lib/speech';
import { playCorrectSound, playErrorSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

export default function SettingsPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const todayActivity = useLiveQuery(() => (db ? db.daily_activity.get(getTodayKey()) : null), []);
  const fileInputRef = useRef(null);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [previewPush, setPreviewPush] = useState(null);
  const [widgetPreviewMood, setWidgetPreviewMood] = useState('happy'); // 'happy' | 'sunglasses' | 'angry'
  const [islandDemoActive, setIslandDemoActive] = useState(false);
  const [aiDiagRunning, setAiDiagRunning] = useState(false);
  const [aiDiagResult, setAiDiagResult] = useState(null);
  const [hasBakedApkKey, setHasBakedApkKey] = useState(false);
  const [pasteBackupOpen, setPasteBackupOpen] = useState(false);
  const [pasteBackupText, setPasteBackupText] = useState('');

  useEffect(() => {
    setPreviewPush(pickDubroNotification({ category: 'passive_aggressive', streak: 7 }));
    resolveEffectiveClientApiKey().then((k) => setHasBakedApkKey(Boolean(k)));
  }, [profile?.customApiKey]);

  const runLiveAiTest = async () => {
    playPopSound();
    setAiDiagRunning(true);
    setAiDiagResult(null);
    const res = await testGeminiConnection(apiKeyInput.trim());
    setAiDiagRunning(false);
    setAiDiagResult(res);
    if (res.ok) {
      playCorrectSound();
      setStatusMsg(`✅ Gemini AI funzionante al 100% (Modello attivo: ${res.modelUsed})!`);
    } else {
      playErrorSound();
    }
  };

  const streak = profile?.streak || 1;
  const xp = profile?.xp || 0;
  const todayMins = Math.round(
    (todayActivity?.readingMins || 0) +
      (todayActivity?.roleplayMins || 0) +
      (todayActivity?.drillMins || 0)
  );

  // 1. Enable & Schedule Notifications (Native Android APK + Guarded Web Fallback)
  const enableNotifications = async () => {
    playPopSound();
    const firstNotif = pickDubroNotification({
      category: 'passive_aggressive',
      streak,
    });
    setPreviewPush(firstNotif);

    if (isNativeAndroidApp()) {
      await requestNativePushPermission();
      await db.profile.update('main', {
        notificationsEnabled: true,
        stalkerMode: true,
      });
      await scheduleNativeDailyReminders({
        enabled: true,
        time: profile?.dailyReminderTime || '19:00',
      });
      await sendNativeDubroNotification({
        title: firstNotif.title,
        body: firstNotif.body,
        mood: firstNotif.mood,
        cta: firstNotif.cta,
      });
      playCorrectSound();
      setStatusMsg('Notifiche Native Xiaomi attivate! Controlla il banner in alto con Dubro.');
      return;
    }

    if (!isWebNotificationSupported()) {
      setStatusMsg('Anteprima generata qui sotto! Installa l’APK per ricevere i banner nativi HyperOS.');
      return;
    }

    const perm = await window.Notification.requestPermission();
    if (perm === 'granted') {
      await db.profile.update('main', {
        notificationsEnabled: true,
        stalkerMode: true,
      });
      playCorrectSound();
      setStatusMsg('Notifiche di Dubro attivate!');
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        reg.active?.postMessage({
          type: 'SHOW_DUBRO_NOTIFICATION',
          notification: firstNotif,
        });
      }
    } else {
      setStatusMsg('Permesso notifiche negato: attivalo nelle impostazioni dell’app.');
    }
  };

  // 2. Test Any Category of Dubro Notification (Zero Crash, Native Heads-Up on APK!)
  const triggerCategoryNotification = async (categoryId) => {
    playPopSound();
    const chosen = pickDubroNotification({
      category: categoryId,
      streak,
    });
    setPreviewPush(chosen);

    if (isNativeAndroidApp()) {
      await requestNativePushPermission();
      await db.profile.update('main', { notificationsEnabled: true });
      await sendNativeDubroNotification({
        title: chosen.title,
        body: chosen.body,
        mood: chosen.mood,
        cta: chosen.cta,
      });
      playCorrectSound();
      setStatusMsg('Notifica nativa HyperOS inviata con l’avatar di Dubro!');
      return;
    }

    if (isWebNotificationSupported()) {
      if (window.Notification.permission !== 'granted') {
        const perm = await window.Notification.requestPermission();
        if (perm !== 'granted') {
          setStatusMsg('Anteprima mostrata qui sotto!');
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
        setStatusMsg('Notifica Web inviata!');
      }
    } else {
      setStatusMsg('Anteprima aggiornata qui sotto!');
    }
  };

  // 3. Toggle Pinned Streak Notification Bar (Fixed: Zero window.Notification crash in APK!)
  const togglePinnedStreakBar = async () => {
    if (!db || !profile) return;
    playPopSound();
    const next = !profile.pinnedStreakBar;

    if (isNativeAndroidApp()) {
      await requestNativePushPermission();
      await db.profile.update('main', {
        pinnedStreakBar: next,
        notificationsEnabled: true,
      });
      await setNativePinnedStreakBar({
        enabled: next,
        streak,
        todayMins,
      });
      if (next) playCorrectSound();
      setStatusMsg(
        next
          ? 'Barra Streak Fissa attivata nella tendina/Lockscreen del tuo Xiaomi 17T Pro!'
          : 'Barra Streak Fissa rimossa.'
      );
      return;
    }

    if (!isWebNotificationSupported()) {
      setStatusMsg('Funzione supportata nativamente nell’APK su Android / Xiaomi HyperOS.');
      return;
    }

    if (window.Notification.permission !== 'granted') {
      const perm = await window.Notification.requestPermission();
      if (perm !== 'granted') {
        setStatusMsg('Concedi il permesso notifiche per fissare la barra Streak.');
        return;
      }
    }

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
      setStatusMsg('Barra Streak Fissa attivata!');
    } else {
      setStatusMsg('Barra Streak Fissa disattivata.');
    }
  };

  // 4. Test Spotify-Style Dynamic Island & Lockscreen Media Player
  const toggleDynamicIslandTest = async () => {
    playPopSound();
    if (islandDemoActive) {
      await dismissXiaomiDynamicIsland();
      setIslandDemoActive(false);
      setStatusMsg('Player Dynamic Island chiuso.');
      return;
    }
    const ok = await updateXiaomiDynamicIsland({
      title: 'Il Primo Caffè sulla Riva di Spalato',
      subtitle: '🦅 Dubro Coach · Podcast Croato + Italiano',
      progress: 85,
      maxProgress: 240,
      isPlaying: true,
      mood: 'sunglasses',
    });
    speakText('Dobar dan! Ovo je tvoj hrvatski podcast na Xiaomi Dynamic Islandu!', {
      lang: 'hr-HR',
      rate: 0.95,
    });
    setIslandDemoActive(true);
    playCorrectSound();
    setStatusMsg(
      ok
        ? 'Dynamic Island stile Spotify attiva! Esci pure sulla Home del tuo Xiaomi 17T Pro per vedere la pillola con le onde sonore intorno alla fotocamera e toccala per espanderla!'
        : 'Audio avviato! (Nell’APK su Xiaomi 17T Pro attiva la Dynamic Island stile Spotify e il player Lockscreen).'
    );
  };

  const saveCustomKey = async (e) => {
    e.preventDefault();
    if (!db) return;
    await db.profile.update('main', { customApiKey: apiKeyInput.trim() });
    playCorrectSound();
    setStatusMsg('Chiave Gemini salvata localmente sul dispositivo!');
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
    const fileName = `croatianbox-backup-${new Date().toISOString().slice(0, 10)}.json`;

    // 1. Inside Native Android APK: save directly to Download/CroatianBox/ AND open native Android Share Sheet!
    if (isNativeAndroidApp()) {
      const nativeRes = await exportNativeBackupFile(json, fileName, { share: true });
      if (nativeRes.ok) {
        playCorrectSound();
        setStatusMsg(
          `✅ Backup salvato in "${nativeRes.savedPath}" e menu Condividi Android aperto!`
        );
        return;
      }
      // Fallback on older APK binary without native export method: Web Share API or Clipboard!
      try {
        if (navigator.share) {
          await navigator.share({
            title: fileName,
            text: json,
          });
          playCorrectSound();
          setStatusMsg('✅ Codice di Backup condiviso!');
          return;
        }
      } catch {
        // User cancelled share or unsupported, fallback to clipboard
      }
      try {
        await navigator.clipboard.writeText(json);
        playCorrectSound();
        setStatusMsg(
          '📋 Backup JSON copiato negli Appunti! Incollalo su Note/WhatsApp o reimportalo con "Incolla Codice".'
        );
        return;
      } catch {
        setPasteBackupOpen(true);
        setPasteBackupText(json);
        setStatusMsg('Copia il testo del backup dal riquadro qui sotto!');
        return;
      }
    }

    // 2. Web / Desktop PWA standard download
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    playCorrectSound();
    setStatusMsg('Backup JSON scaricato!');
  };

  const handleCopyBackupCode = async () => {
    playPopSound();
    const json = await exportDatabaseJSON();
    if (!json) return;
    try {
      await navigator.clipboard.writeText(json);
      playCorrectSound();
      setStatusMsg('📋 Codice completo dei tuoi progressi copiato negli Appunti!');
    } catch {
      setPasteBackupOpen(true);
      setPasteBackupText(json);
      setStatusMsg('Seleziona e copia il codice dal riquadro aperto qui sotto.');
    }
  };

  const handleRestoreNativeAutoBackup = async () => {
    playPopSound();
    const found = await readNativeAutoBackupFromDevice();
    if (!found?.found || !found.json) {
      playErrorSound();
      setStatusMsg('Nessun auto-backup trovato in Download/CroatianBox su questo telefono.');
      return;
    }
    try {
      await importDatabaseJSON(found.json);
      playCorrectSound();
      setStatusMsg(`✅ Progressi ripristinati automaticamente da ${found.source}!`);
    } catch (e) {
      playErrorSound();
      setStatusMsg(`Errore ripristino auto-backup: ${e.message}`);
    }
  };

  const handlePasteImport = async () => {
    if (!pasteBackupText.trim()) return;
    try {
      await importDatabaseJSON(pasteBackupText.trim());
      playCorrectSound();
      setPasteBackupText('');
      setPasteBackupOpen(false);
      setStatusMsg('✅ Progressi ripristinati al 100% dal codice incollato!');
    } catch (e) {
      playErrorSound();
      setStatusMsg(`Codice non valido: ${e.message}`);
    }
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
        <DubroMascot mood="sunglasses" size={76} />
        <div className="min-w-0 flex-1">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1CB0F6] text-white text-[10px] font-black uppercase">
            {isNativeAndroidApp() ? '📱 APK Nativo Xiaomi Attivo' : 'PWA & APK Xiaomi 17T Pro'}
          </span>
          <h1 className="text-lg font-black leading-tight mt-1">
            Widget Blu, Dynamic Island & Notifiche
          </h1>
          <p className="text-xs font-bold text-slate-500 mt-0.5">
            Audio TTS nativo, Dynamic Island stile Spotify, Widget Blu con Dubro e notifiche push!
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
          1. NATIVE BLUE WIDGET + SPOTIFY-STYLE DYNAMIC ISLAND & AUDIO TEST
         ===================================================================== */}
      <section className="card-surface p-4 space-y-4 border-2 border-[#1CB0F6]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-sm flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#1CB0F6] shrink-0" />
            Widget Blu Proprietario & Dynamic Island
          </h2>
          <span className="stat-pill text-[#1CB0F6]">Xiaomi 17T Pro</span>
        </div>

        {/* Exact Preview of the New Native Blue Canvas Widget */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-black text-slate-400">
            <span>NUOVO WIDGET NATIVO BLU (4x2):</span>
            <div className="flex gap-1">
              <button
                onClick={() => {
                  playPopSound();
                  setWidgetPreviewMood('happy');
                }}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                  widgetPreviewMood === 'happy'
                    ? 'bg-[#1CB0F6] text-white'
                    : 'bg-slate-200 dark:bg-slate-800'
                }`}
              >
                🌊 Blu Classico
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
              widgetPreviewMood === 'sunglasses'
                ? 'from-[#00C4B4] to-[#028090]'
                : 'from-[#1CB0F6] to-[#028090]'
            }`}
          >
            <DubroMascot mood={widgetPreviewMood} size={80} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-black flex items-center gap-1">
                  <Flame className="w-6 h-6 text-[#FFC800] fill-[#FFC800]" />
                  {streak} {streak === 1 ? 'GIORNO' : 'GIORNI'}
                </span>
                <span className="text-[10px] font-black bg-black/25 px-2 py-0.5 rounded-full text-[#FFC800]">
                  ⚡ {xp} XP
                </span>
              </div>
              <p className="text-xs font-extrabold leading-snug">
                {widgetPreviewMood === 'sunglasses'
                  ? 'Svaka čast! La fiamma oggi è salva!'
                  : 'Dobar dan! Facciamo 1 lezione rapida?'}
              </p>
              <div className="grid grid-cols-7 gap-1 max-w-[210px]">
                {['G', 'V', 'S', 'D', 'L', 'M', 'M'].map((d, i) => (
                  <div
                    key={i}
                    className={`rounded-md py-0.5 text-center text-[10px] font-black ${
                      widgetPreviewMood === 'sunglasses' && i >= 5
                        ? 'bg-[#FFC800] text-[#0F172A]'
                        : i === 6
                        ? 'bg-white/25 ring-2 ring-[#FFC800]'
                        : 'bg-black/20 text-white/80'
                    }`}
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-[#0F172A] font-black text-[10px]">
                  <Play className="w-2.5 h-2.5 fill-current text-[#58CC02]" />
                  Tocca e salva la Streak
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons for Native Widget, Spotify Dynamic Island, Native TTS Test & Pinned Bar */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={async () => {
              playPopSound();
              const ok = await syncXiaomiNativeWidget({
                streak,
                xp,
                todayMins,
                cefr: profile?.cefr || 'A0',
                mood: widgetPreviewMood,
                quote:
                  widgetPreviewMood === 'sunglasses'
                    ? 'Svaka čast! La fiamma oggi è salva!'
                    : 'Dobar dan! Facciamo 1 lezione rapida?',
              });
              playCorrectSound();
              setStatusMsg(
                ok
                  ? 'Widget Blu sulla Home del tuo Xiaomi aggiornato all’istante!'
                  : 'Stile Widget aggiornato!'
              );
            }}
            className="btn-sky min-h-[44px] py-2 text-xs"
          >
            🔄 Aggiorna Widget Blu
          </button>

          <button
            onClick={toggleDynamicIslandTest}
            className={`${
              islandDemoActive ? 'btn-flame' : 'btn-green'
            } min-h-[44px] py-2 text-xs`}
          >
            {islandDemoActive ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" /> Chiudi Island
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" /> Dynamic Island
              </>
            )}
          </button>
        </div>

        {/* Native Audio Voice Check + Pinned Streak Bar */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              playPopSound();
              speakText('Bok prijatelju! Čuješ li moj hrvatski glas jasno i glasno?', {
                lang: 'hr-HR',
                rate: profile?.speechRate || 0.95,
              });
              setStatusMsg('Test voce nativa Croata hr-HR in riproduzione!');
            }}
            className="btn-neutral min-h-[42px] py-2 text-xs"
          >
            <Volume2 className="w-4 h-4 text-[#00C4B4]" /> Test Audio Voce
          </button>

          <button
            onClick={togglePinnedStreakBar}
            className={`min-h-[42px] py-2 text-xs ${
              profile?.pinnedStreakBar ? 'btn-green' : 'btn-adriatic'
            }`}
          >
            <Pin className="w-4 h-4" />
            {profile?.pinnedStreakBar ? 'Barra Fissa: ON ✓' : 'Fissa Barra Streak'}
          </button>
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
          <span className="stat-pill text-[#58CC02]">Nativo APK</span>
        </div>

        {previewPush && (
          <div className="p-3.5 rounded-3xl bg-[#0F172A] text-white border-2 border-slate-700 shadow-lg space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
              <span>BANNER NOTIFICA HYPEROS · ADESSO</span>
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

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <span className="text-xs font-extrabold">Orario promemoria giornaliero:</span>
            <input
              type="time"
              value={profile?.dailyReminderTime || '19:00'}
              onChange={async (e) => {
                const newTime = e.target.value;
                await db.profile.update('main', { dailyReminderTime: newTime });
                if (isNativeAndroidApp() && profile?.notificationsEnabled) {
                  await scheduleNativeDailyReminders({ enabled: true, time: newTime });
                }
              }}
              className="p-1.5 rounded-xl bg-white dark:bg-slate-900 font-black text-xs border border-slate-300 dark:border-slate-700"
            />
          </div>

          <button onClick={enableNotifications} className="w-full btn-gold text-xs">
            <Bell className="w-4 h-4" />
            {profile?.notificationsEnabled
              ? 'Notifiche Attive ✓ (Tocca per inviare ora un Banner)'
              : 'Attiva Notifiche Push Native con Dubro'}
          </button>
        </div>

        <div className="space-y-2">
          <span className="text-[11px] font-black uppercase text-slate-400 block">
            Tocca una categoria per far scattare subito la notifica sul tuo Xiaomi:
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
                  Invia Push →
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. PERSISTENT AUTO-BACKUP, NATIVE DOWNLOADS EXPORT & PASTE RESTORE
         ===================================================================== */}
      <section className="card-surface p-4 space-y-3 border-2 border-[#58CC02]/50">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-sm flex items-center gap-2">
            <Download className="w-4 h-4 text-[#58CC02]" /> Salvataggio Progressi Anti-Reset
          </h2>
          <span className="stat-pill text-[#58CC02]">Auto-Sync Attivo</span>
        </div>

        <p className="text-xs font-bold text-slate-500 leading-relaxed">
          Ogni nuova versione dell’APK ora usa una <strong>firma persistente unica</strong> (puoi installare il nuovo APK direttamente sopra quello vecchio senza disinstallare e <strong>non perdi nulla</strong>!) + salva un <strong>Auto-Backup continuo</strong> in <code>Download/CroatianBox/</code> sul tuo Xiaomi!
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={handleExportBackup} className="btn-adriatic text-xs">
            <Download className="w-4 h-4" /> Salva & Condividi JSON
          </button>
          <button onClick={() => fileInputRef.current?.click()} className="btn-neutral text-xs">
            <Upload className="w-4 h-4 text-[#00C4B4]" /> Importa File JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackup}
            className="hidden"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={handleCopyBackupCode} className="btn-neutral text-xs">
            <Copy className="w-4 h-4 text-[#F59E0B]" /> Copia Codice Backup
          </button>
          <button
            onClick={() => {
              playPopSound();
              setPasteBackupOpen((v) => !v);
            }}
            className="btn-neutral text-xs"
          >
            <Sparkles className="w-4 h-4 text-[#CE82FF]" /> Incolla Codice
          </button>
        </div>

        {isNativeAndroidApp() && (
          <button
            onClick={handleRestoreNativeAutoBackup}
            className="w-full btn-green text-xs"
          >
            <RefreshCw className="w-4 h-4" /> Ripristina 1-Tap da Auto-Backup Telefono (Download/CroatianBox)
          </button>
        )}

        {pasteBackupOpen && (
          <div className="space-y-2 pt-1">
            <textarea
              rows={4}
              value={pasteBackupText}
              onChange={(e) => setPasteBackupText(e.target.value)}
              placeholder='Incolla qui il JSON di backup {"app":"CroatianBox",...} copiato dalla versione precedente...'
              className="duo-input text-xs font-mono"
            />
            <button
              onClick={handlePasteImport}
              disabled={!pasteBackupText.trim()}
              className="w-full btn-gold text-xs disabled:opacity-40"
            >
              Ripristina Progressi dal Codice Incollato
            </button>
          </div>
        )}
      </section>

      {/* =====================================================================
          4. VOICE TTS SPEED & GEMINI API KEY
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
                speakText('Dobar dan, ovako zvuči hrvatski!', {
                  lang: 'hr-HR',
                  rate: opt.rate,
                });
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

      <section className="card-surface p-4 space-y-3 border-2 border-[#00C4B4]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#F59E0B]" /> Motore Gemini 3.5 AI & Diagnostica Crediti
          </h2>
          <span className="stat-pill text-[#00A896]">
            {profile?.customApiKey
              ? 'Chiave Utente ✓'
              : hasBakedApkKey
              ? 'Chiave Integrata ✓'
              : 'Verifica'}
          </span>
        </div>

        <p className="text-xs font-bold text-slate-500">
          Alimenta Podcast Studio Multi-Voce (Marko & Elena), Roleplay, Esaminatore Ufficiale A1-B2 e Palestra Grammatica Infinita. Premi <strong>Test Connessione AI</strong> per verificare chiave e crediti in tempo reale!
        </p>

        <form onSubmit={saveCustomKey} className="space-y-2">
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={
              profile?.customApiKey
                ? '•••••••••••••••••••• (Chiave salvata su questo telefono)'
                : hasBakedApkKey
                ? 'Chiave APK già preconfigurata (incolla qui solo se vuoi sostituirla)'
                : 'Incolla AIzaSy... per abilitare tutte le funzioni AI'
            }
            className="duo-input text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="submit"
              disabled={!apiKeyInput.trim()}
              className="btn-gold text-xs disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" /> Salva Chiave
            </button>
            <button
              type="button"
              onClick={runLiveAiTest}
              disabled={aiDiagRunning}
              className="btn-adriatic text-xs"
            >
              <Stethoscope className="w-4 h-4" />
              {aiDiagRunning ? 'Test in corso...' : '🩺 Test Connessione AI'}
            </button>
          </div>
          {profile?.customApiKey && (
            <button type="button" onClick={clearCustomKey} className="w-full btn-neutral text-xs py-1.5">
              Rimuovi chiave personalizzata
            </button>
          )}
        </form>

        {aiDiagResult && (
          <div
            className={`p-3.5 rounded-2xl border-2 text-xs space-y-2 ${
              aiDiagResult.ok
                ? 'bg-[#58CC02]/15 border-[#58CC02]'
                : 'bg-[#FF5A36]/15 border-[#FF5A36]'
            }`}
          >
            {aiDiagResult.ok ? (
              <div className="font-black text-[#3B8C00] dark:text-[#58CC02] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Connessione Riuscita! Modello: {aiDiagResult.modelUsed} — "{aiDiagResult.data?.saluto || 'AI pronta!'}"
                </span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="font-black text-[#FF5A36] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{aiDiagResult.errorInfo?.titleIt || 'Errore AI'}</span>
                </div>
                <p className="font-bold">{aiDiagResult.errorInfo?.detailIt}</p>
              </div>
            )}

            {Array.isArray(aiDiagResult.logs) && aiDiagResult.logs.length > 0 && (
              <div className="p-2.5 rounded-xl bg-slate-950 text-emerald-300 font-mono text-[10px] space-y-0.5 max-h-36 overflow-y-auto">
                {aiDiagResult.logs.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
