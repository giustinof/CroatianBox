'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Headphones,
  Play,
  Square,
  SkipForward,
  SkipBack,
  Repeat,
  Volume2,
} from 'lucide-react';
import { db, recordActivity } from '@/lib/db';
import { speakText, stopSpeaking } from '@/lib/speech';
import { playWalkPromptChime, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

export default function AudioWalkPage() {
  const vaultItems = useLiveQuery(() => (db ? db.vault.toArray() : []), []) || [];
  const mistakes = useLiveQuery(() => (db ? db.mistake_log.toArray() : []), []) || [];

  const [playing, setPlaying] = useState(false);
  const [trackIdx, setTrackIdx] = useState(0);
  const [stageLabel, setStageLabel] = useState('Pronto per camminare o guidare');
  const [pauseCountdown, setPauseCountdown] = useState(0);
  const abortRef = useRef(false);

  const playlist = vaultItems.length
    ? vaultItems
    : [
        {
          hr: 'Jednu veliku kavu s mlijekom, molim',
          it: 'Un caffè grande con latte, per favore',
          category: 'Bar',
        },
      ];

  const currentItem = playlist[trackIdx % playlist.length];

  useEffect(() => {
    return () => {
      abortRef.current = true;
      stopSpeaking();
    };
  }, []);

  const waitMs = (ms, withCountdown = false) =>
    new Promise((resolve) => {
      if (!withCountdown) {
        const t = setTimeout(resolve, ms);
        return () => clearTimeout(t);
      }
      let remaining = ms / 1000;
      setPauseCountdown(remaining);
      const interval = setInterval(() => {
        if (abortRef.current) {
          clearInterval(interval);
          setPauseCountdown(0);
          resolve();
          return;
        }
        remaining = Math.max(0, +(remaining - 0.5).toFixed(1));
        setPauseCountdown(remaining);
        if (remaining <= 0) {
          clearInterval(interval);
          resolve();
        }
      }, 500);
    });

  const runLoop = async (startIndex) => {
    abortRef.current = false;
    setPlaying(true);
    let idx = startIndex;

    while (!abortRef.current && playlist.length > 0) {
      const item = playlist[idx % playlist.length];
      setTrackIdx(idx % playlist.length);

      // 1. Speak Italian prompt
      setStageLabel('🇮🇹 Ascolta il prompt in Italiano...');
      await speakText(item.it, { lang: 'it-IT', rate: 1.0 });
      if (abortRef.current) break;

      // 2. Soft chime + 3.5-second silent pause for user to speak out loud
      playWalkPromptChime();
      setStageLabel('🗣️ Tocca a te! Dillo a voce alta in Croato...');
      await waitMs(3500, true);
      if (abortRef.current) break;

      // 3. Croatian answer #1 slow (0.85x)
      setStageLabel('🇭🇷 Risposta Croata Lenta (0.85x)...');
      await speakText(item.hr, { lang: 'hr-HR', rate: 0.85 });
      if (abortRef.current) break;

      await waitMs(700, false);
      if (abortRef.current) break;

      // 4. Croatian answer #2 native speed (1.0x)
      setStageLabel('🇭🇷 Risposta Croata Nativa (1.0x)...');
      await speakText(item.hr, { lang: 'hr-HR', rate: 1.0 });
      if (abortRef.current) break;

      await recordActivity({ xp: 5, readingMins: 0.5 });
      await waitMs(1100, false);
      idx = (idx + 1) % playlist.length;
    }

    setPlaying(false);
    setPauseCountdown(0);
    setStageLabel('In pausa');
  };

  const handleStop = () => {
    abortRef.current = true;
    stopSpeaking();
    setPlaying(false);
    setPauseCountdown(0);
    setStageLabel('Fermato');
  };

  const skipTo = (delta) => {
    playPopSound();
    const next = (trackIdx + delta + playlist.length) % playlist.length;
    if (playing) {
      handleStop();
      setTimeout(() => runLoop(next), 150);
    } else {
      setTrackIdx(next);
    }
  };

  return (
    <div className="space-y-5">
      {/* Screen-Off Friendly Dark Player Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-b from-[#0B132B] to-[#16213E] text-white border-2 border-[#00A896] shadow-2xl text-center space-y-5">
        <div className="flex items-center justify-between text-xs font-black text-[#00A896]">
          <span className="flex items-center gap-1.5">
            <Headphones className="w-4 h-4" /> MODALITÀ PASSEGGIATA / AUTO
          </span>
          <span className="flex items-center gap-1 text-[#FFB703]">
            <Repeat className="w-3.5 h-3.5" /> Loop ({trackIdx + 1}/{playlist.length})
          </span>
        </div>

        <div className="flex justify-center">
          <DubroMascot mood={playing ? 'sunglasses' : 'happy'} size={102} />
        </div>

        {/* Dynamic Phase Status */}
        <div className="px-4 py-2 rounded-full bg-white/10 inline-block text-xs font-black text-[#FFB703]">
          {stageLabel}
          {pauseCountdown > 0 ? ` (${pauseCountdown}s)` : ''}
        </div>

        {/* Large Glanceable Prompts for Car / Walking */}
        {currentItem && (
          <div className="space-y-2 py-2">
            <p className="text-sm font-bold text-slate-300">🇮🇹 {currentItem.it}</p>
            <h1 className="text-2xl font-black text-white leading-snug">{currentItem.hr}</h1>
            {currentItem.grammarTag && (
              <span className="inline-block text-[11px] font-bold text-[#00A896]">
                {currentItem.grammarTag}
              </span>
            )}
          </div>
        )}

        {/* Giant Thumb Controls */}
        <div className="flex items-center justify-center gap-4 pt-2">
          <button
            onClick={() => skipTo(-1)}
            className="p-4 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95"
            aria-label="Precedente"
          >
            <SkipBack className="w-6 h-6" />
          </button>

          {playing ? (
            <button
              onClick={handleStop}
              className="w-20 h-20 rounded-full bg-[#FF5A36] border-b-4 border-[#C93B1B] flex items-center justify-center shadow-xl active:translate-y-[2px]"
              aria-label="Stop"
            >
              <Square className="w-8 h-8 fill-current" />
            </button>
          ) : (
            <button
              onClick={() => runLoop(trackIdx)}
              className="w-20 h-20 rounded-full bg-[#00A896] border-b-4 border-[#028090] flex items-center justify-center shadow-xl active:translate-y-[2px]"
              aria-label="Avvia playlist hands-free"
            >
              <Play className="w-9 h-9 fill-current ml-1" />
            </button>
          )}

          <button
            onClick={() => skipTo(1)}
            className="p-4 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95"
            aria-label="Successiva"
          >
            <SkipForward className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* How It Works */}
      <div className="card-surface p-4 space-y-2 text-xs">
        <h2 className="font-black text-sm">Come funziona il ciclo Hands-Free:</h2>
        <p className="font-bold text-slate-600 dark:text-slate-300">
          1️⃣ Voce Italiana → 2️⃣ Campanello + <strong>3.5s di silenzio</strong> per farti tradurre ad alta voce → 3️⃣ Risposta Croata a <strong>0.85x</strong> e poi <strong>1.0x</strong>.
        </p>
        <p className="text-[11px] text-slate-500 font-bold">
          Include tutte le {playlist.length} espressioni salvate nel tuo Vault ({mistakes.length}{' '}
          errori recenti tracciati).
        </p>
      </div>

      {/* Upcoming Queue */}
      <div className="card-surface p-4 space-y-2">
        <h3 className="font-black text-xs uppercase text-slate-400">Coda Brani Vocabolario</h3>
        <div className="space-y-1.5 max-h-60 overflow-y-auto">
          {playlist.map((w, idx) => (
            <button
              key={w.id || idx}
              onClick={() => {
                setTrackIdx(idx);
                speakText(w.hr, { lang: 'hr-HR', rate: 0.95 });
              }}
              className={`w-full text-left p-2.5 rounded-2xl flex items-center justify-between text-xs transition-all ${
                idx === trackIdx
                  ? 'bg-[#00A896]/15 border border-[#00A896] font-black'
                  : 'bg-slate-50 dark:bg-slate-800/60 font-bold'
              }`}
            >
              <div className="truncate pr-2">
                <span className="block truncate">{w.hr}</span>
                <span className="text-[11px] text-slate-500 block truncate">{w.it}</span>
              </div>
              <Volume2 className="w-4 h-4 text-[#00A896] shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
