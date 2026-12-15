'use client';

import React, { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  KeyRound,
  Download,
  Upload,
  Bell,
  CheckCircle2,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { db, exportDatabaseJSON, importDatabaseJSON } from '@/lib/db';
import { playCorrectSound, playErrorSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

export default function SettingsPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const fileInputRef = useRef(null);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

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
    setStatusMsg('Chiave locale rimossa (verrà usata GEMINI_API_KEY di Vercel o la modalità 100% Offline).');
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
      setStatusMsg('Progresso ripristinato al 100% dal file JSON!');
    } catch (err) {
      playErrorSound();
      setStatusMsg(`Errore importazione: ${err.message}`);
    }
  };

  const enableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setStatusMsg('Notifiche Web non supportate su questo browser.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      await db.profile.update('main', { notificationsEnabled: true });
      playCorrectSound();
      setStatusMsg('Notifiche attivate! Riceverai promemoria 35m e Slang del Giorno.');
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        reg.active?.postMessage({ type: 'TRIGGER_SLANG_OF_DAY' });
      }
    } else {
      setStatusMsg('Permesso notifiche negato dal browser.');
    }
  };

  const sendTestPush = async (type) => {
    playPopSound();
    if ('serviceWorker' in navigator && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker.ready;
      reg.active?.postMessage({ type, streak: profile?.streak || 1 });
      setStatusMsg('Notifica inviata tramite Service Worker!');
    } else {
      await enableNotifications();
    }
  };

  return (
    <div className="space-y-4">
      <div className="card-surface p-4 flex items-center gap-3">
        <DubroMascot mood="happy" size={68} />
        <div>
          <span className="text-[10px] font-black uppercase text-[#00A896]">
            PWA Offline-First & Cloud AI
          </span>
          <h1 className="text-xl font-black">Impostazioni & Backup</h1>
          <p className="text-xs font-bold text-slate-500">
            Tutti i tuoi progressi risiedono sul dispositivo in IndexedDB (compatibile Vercel 100%).
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-[#58CC02]/15 border-2 border-[#58CC02] text-xs font-black flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#58CC02] shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* 1-Tap JSON Backup Export / Import */}
      <div className="card-surface p-4 space-y-3">
        <h2 className="font-black text-sm flex items-center gap-2">
          <Download className="w-4 h-4 text-[#00A896]" /> 1-Tap Backup & Trasferimento Dispositivo
        </h2>
        <p className="text-xs font-bold text-slate-500">
          Esporta o importa in un tocco XP, Serie, 18 Unità, Vault SM-2 e Sessioni Roleplay.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={handleExportBackup} className="btn-adriatic text-xs">
            <Download className="w-4 h-4" /> Esporta JSON
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-neutral text-xs"
          >
            <Upload className="w-4 h-4 text-[#00A896]" /> Importa JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
        </div>
      </div>

      {/* Optional Gemini API Key Fallback Setup */}
      <div className="card-surface p-4 space-y-3 border-2 border-[#FFB703]/60">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#FFB703]" /> Gemini AI Engine (2.5 Flash / Flash-Lite)
          </h2>
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#00A896]/15 text-[#00A896]">
            {profile?.customApiKey ? 'Chiave Locale Attiva' : 'Env Vercel / Offline'}
          </span>
        </div>
        <p className="text-xs font-bold text-slate-500 leading-relaxed">
          Se su Vercel hai già configurato <code>GEMINI_API_KEY</code>, non serve nulla! Altrimenti puoi incollare qui una chiave Gemini personale (salvata solo nel tuo IndexedDB locale):
        </p>

        <form onSubmit={saveCustomKey} className="space-y-2">
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={
              profile?.customApiKey
                ? '•••••••••••••••••••••••• (Chiave salvata)'
                : 'Incolla AIzaSy... (Opzionale)'
            }
            className="w-full p-3 rounded-2xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!apiKeyInput.trim()}
              className="flex-1 btn-gold text-xs disabled:opacity-40"
            >
              Salva Chiave Locale
            </button>
            {profile?.customApiKey && (
              <button
                type="button"
                onClick={clearCustomKey}
                className="btn-neutral text-xs px-3"
              >
                Rimuovi
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Speech Speed & Preferences */}
      <div className="card-surface p-4 space-y-3">
        <h2 className="font-black text-sm flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#8338EC]" /> Velocità Voce TTS Croata (`hr-HR`)
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {[
            { rate: 0.75, label: '0.75x Lento' },
            { rate: 1.0, label: '1.0x Normale' },
            { rate: 1.15, label: '1.15x Nativo Fast' },
          ].map((opt) => (
            <button
              key={opt.rate}
              onClick={async () => {
                playPopSound();
                await db.profile.update('main', { speechRate: opt.rate });
              }}
              className={`py-2.5 rounded-2xl text-xs font-black border-2 ${
                profile?.speechRate === opt.rate
                  ? 'bg-[#00A896] text-white border-[#028090]'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* PWA Scheduled Web Notifications */}
      <div className="card-surface p-4 space-y-3">
        <h2 className="font-black text-sm flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#FF5A36]" /> Notifiche Push PWA & Slang del Giorno
        </h2>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-500">Orario promemoria 35 minuti:</span>
          <input
            type="time"
            value={profile?.dailyReminderTime || '19:00'}
            onChange={(e) => db.profile.update('main', { dailyReminderTime: e.target.value })}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-black text-xs"
          />
        </div>

        <button onClick={enableNotifications} className="w-full btn-flame text-xs">
          <Bell className="w-4 h-4" />
          {profile?.notificationsEnabled
            ? 'Notifiche Push Attive ✓'
            : 'Attiva Promemoria Giornalieri & Salva-Serie'}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => sendTestPush('TRIGGER_SLANG_OF_DAY')}
            className="btn-spicy text-[11px] py-2"
          >
            <Sparkles className="w-3.5 h-3.5" /> Testa Push "Slang del Giorno"
          </button>
          <button
            onClick={() => sendTestPush('TRIGGER_STREAK_SAVER')}
            className="btn-neutral text-[11px] py-2"
          >
            🔥 Testa Alert Salva-Serie
          </button>
        </div>
      </div>
    </div>
  );
}
