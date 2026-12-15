'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Map,
  Flame,
  Mic,
  Sparkles,
  PenTool,
  Settings,
  Volume2,
  VolumeX,
  Moon,
  Sun,
  Gem,
  BarChart3,
} from 'lucide-react';
import { db, ensureSeeded } from '@/lib/db';
import { initVoices } from '@/lib/speech';
import { setSoundMuted, playPopSound } from '@/lib/soundEffects';
import { BrandLogo } from './DubroMascot';

const NAV_ITEMS = [
  { href: '/', label: 'Percorso', icon: Map, activeBg: 'bg-[#00C4B4]/15 text-[#00A896] border-[#00C4B4]/40' },
  { href: '/alphabet', label: 'Suoni/150', icon: Sparkles, activeBg: 'bg-[#FFC800]/20 text-[#B45309] dark:text-[#FFC800] border-[#FFC800]/50' },
  { href: '/grammar', label: 'Grammatica', icon: PenTool, activeBg: 'bg-[#1CB0F6]/15 text-[#1180B5] dark:text-[#38BDF8] border-[#1CB0F6]/40' },
  { href: '/survival', label: 'Survival', icon: Flame, activeBg: 'bg-[#FF5A36]/15 text-[#FF5A36] border-[#FF5A36]/40' },
  { href: '/roleplay', label: 'Voce/Slang', icon: Mic, activeBg: 'bg-[#CE82FF]/20 text-[#8638BD] dark:text-[#CE82FF] border-[#CE82FF]/40' },
];

export default function AppShell({ children }) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);

  useEffect(() => {
    let mounted = true;
    ensureSeeded().then(() => {
      if (mounted) setReady(true);
    });
    initVoices();

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!profile) return;
    setSoundMuted(!profile.soundEnabled);
    const html = document.documentElement;
    if (profile.darkMode) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [profile]);

  const toggleDark = async () => {
    if (!db || !profile) return;
    playPopSound();
    await db.profile.update('main', { darkMode: !profile.darkMode });
  };

  const toggleSound = async () => {
    if (!db || !profile) return;
    const next = !profile.soundEnabled;
    setSoundMuted(!next);
    await db.profile.update('main', { soundEnabled: next });
  };

  const toggleRegional = async () => {
    if (!db || !profile) return;
    playPopSound();
    const next = profile.regionalMode === 'HR' ? 'BCS' : 'HR';
    await db.profile.update('main', { regionalMode: next });
  };

  const isLessonScreen = pathname?.startsWith('/lesson/');

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col items-center bg-[#E9F0F7] dark:bg-[#060B19]">
      {/* Strict Viewport-Contained Mobile Frame (Zero Horizontal Overflow) */}
      <div className="w-full max-w-lg min-h-screen overflow-x-hidden flex flex-col bg-[#F4F8FB] dark:bg-[#0B132B] shadow-2xl relative">
        {/* Duolingo-Inspired Capsule HUD Header (Fits 320px-430px with zero overflow) */}
        {!isLessonScreen && (
          <header className="sticky top-0 z-30 backdrop-blur-md bg-[#F4F8FB]/95 dark:bg-[#0B132B]/95 border-b-2 border-slate-200/90 dark:border-slate-800 px-3 py-2">
            <div className="flex items-center justify-between gap-1.5 max-w-full">
              {/* Brand + Flag Mode Toggle */}
              <div className="flex items-center gap-1.5 min-w-0">
                <Link href="/" className="flex items-center gap-1.5 shrink-0">
                  <BrandLogo size={30} />
                </Link>
                <button
                  onClick={toggleRegional}
                  className="stat-pill text-[11px] px-2 py-1"
                  title="Cambia modalità Croazia (HR) / Confronto Balcanico (BCS)"
                >
                  <span>{profile?.regionalMode === 'BCS' ? '🇭🇷🇷🇸 BCS' : '🇭🇷 HR'}</span>
                </button>
              </div>

              {/* Game Capsule Counters (Streak, Gems, Stats, Settings) */}
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="stat-pill text-[#FF5A36]" title="Serie giornaliera">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  <span>{profile?.streak || 1}</span>
                </div>

                <div className="stat-pill text-[#1CB0F6]" title="Gemme">
                  <Gem className="w-3.5 h-3.5 fill-current" />
                  <span>{profile?.gems ?? 150}</span>
                </div>

                <Link
                  href="/stats"
                  onClick={() => playPopSound()}
                  className={`p-1.5 rounded-xl border-2 border-b-[3px] transition-all ${
                    pathname === '/stats'
                      ? 'bg-[#FFC800] text-[#1E293B] border-[#CC9200]'
                      : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                  title="Statistiche & Vault"
                >
                  <BarChart3 className="w-4 h-4" />
                </Link>

                <button
                  onClick={toggleSound}
                  className="p-1.5 rounded-xl bg-white dark:bg-[#16213E] border-2 border-b-[3px] border-slate-200 dark:border-slate-700"
                  aria-label="Audio"
                >
                  {profile?.soundEnabled !== false ? (
                    <Volume2 className="w-4 h-4 text-[#00C4B4]" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                <button
                  onClick={toggleDark}
                  className="p-1.5 rounded-xl bg-white dark:bg-[#16213E] border-2 border-b-[3px] border-slate-200 dark:border-slate-700"
                  aria-label="Tema"
                >
                  {profile?.darkMode ? (
                    <Sun className="w-4 h-4 text-[#FFC800]" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-600" />
                  )}
                </button>

                <Link
                  href="/settings"
                  onClick={() => playPopSound()}
                  className={`p-1.5 rounded-xl border-2 border-b-[3px] transition-all ${
                    pathname === '/settings'
                      ? 'bg-[#00C4B4] text-white border-[#028090]'
                      : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                  aria-label="Impostazioni"
                >
                  <Settings className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </header>
        )}

        {/* Main Viewport-Safe Content */}
        <main
          className={`flex-1 w-full max-w-full overflow-x-hidden px-3.5 pt-3 ${
            isLessonScreen ? 'pb-8' : 'pb-24'
          }`}
        >
          {!ready ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <BrandLogo size={56} />
              <p className="text-sm font-black text-slate-500 animate-pulse">
                Caricamento CroatianBox...
              </p>
            </div>
          ) : (
            children
          )}
        </main>

        {/* Playful Duolingo-Style Bottom Thumb-Zone Navigation (Zero Overflow) */}
        {!isLessonScreen && (
          <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-40 bg-white/95 dark:bg-[#111A33]/95 backdrop-blur-md border-t-2 border-slate-200 dark:border-slate-800 px-2 py-1.5">
            <div className="grid grid-cols-5 gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isVoiceCluster =
                  item.href === '/roleplay' &&
                  (pathname === '/roleplay' ||
                    pathname === '/slang' ||
                    pathname === '/vault' ||
                    pathname === '/audio-walk');
                const active = pathname === item.href || isVoiceCluster;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => playPopSound()}
                    className={`min-h-[50px] rounded-2xl flex flex-col items-center justify-center gap-0.5 border-2 transition-all px-0.5 ${
                      active
                        ? `${item.activeBg} font-black`
                        : 'border-transparent text-slate-400 dark:text-slate-400 font-extrabold hover:text-slate-700'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-[10px] leading-none truncate max-w-full">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
