'use client';

import React, { useEffect, useRef, useState } from 'react';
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
import { db, ensureSeeded, getTodayKey } from '@/lib/db';
import { pickDubroNotification } from '@/lib/notificationsData';
import {
  isNativeAndroidApp,
  isWebNotificationSupported,
  syncNativeStatusBarTheme,
  syncXiaomiNativeWidget,
  setNativePinnedStreakBar,
  sendNativeDubroNotification,
} from '@/lib/nativeBridge';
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
  const lastFiredMinuteRef = useRef('');

  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const todayActivity = useLiveQuery(() => (db ? db.daily_activity.get(getTodayKey()) : null), []);

  useEffect(() => {
    let mounted = true;
    ensureSeeded().then(() => {
      if (mounted) setReady(true);
    });
    initVoices();

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !isNativeAndroidApp()) {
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
    syncNativeStatusBarTheme(Boolean(profile.darkMode));
  }, [profile]);

  // Always keep Native Blue Xiaomi Home Widget & Pinned Streak Bar synced (Safe in both APK & Web!)
  useEffect(() => {
    if (!profile || typeof window === 'undefined') return;

    const todayMins = Math.round(
      (todayActivity?.readingMins || 0) +
        (todayActivity?.roleplayMins || 0) +
        (todayActivity?.drillMins || 0)
    );
    const savedToday = todayMins >= 5;

    if (isNativeAndroidApp()) {
      syncXiaomiNativeWidget({
        streak: profile.streak || 1,
        xp: profile.xp || 0,
        todayMins,
        cefr: profile.cefr || 'A0',
        mood: savedToday ? 'sunglasses' : 'happy',
        quote: savedToday
          ? 'Svaka čast! La fiamma oggi è salva!'
          : 'Dobar dan! Facciamo 1 lezione rapida?',
      });

      if (profile.pinnedStreakBar) {
        setNativePinnedStreakBar({
          enabled: true,
          streak: profile.streak || 1,
          todayMins,
        });
      }
      return;
    }

    // Web PWA fallback (Strictly guarded with isWebNotificationSupported!)
    if (
      profile.pinnedStreakBar &&
      isWebNotificationSupported() &&
      window.Notification.permission === 'granted' &&
      'serviceWorker' in navigator
    ) {
      navigator.serviceWorker.ready
        .then((reg) => {
          reg.active?.postMessage({
            type: 'UPDATE_PINNED_STREAK_BAR',
            streak: profile.streak || 1,
            todayMins,
          });
        })
        .catch(() => {});
    }
  }, [profile?.pinnedStreakBar, profile?.streak, profile?.xp, todayActivity]);

  // Multi-Slot Smart Duolingo-Style Dubro Scheduler (Native APK + Guarded Web)
  useEffect(() => {
    if (!profile?.notificationsEnabled || typeof window === 'undefined') return;

    const timer = setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      if (lastFiredMinuteRef.current === hhmm) return;

      const todayXp = todayActivity?.xp || 0;
      const stalkerMode = profile.stalkerMode !== false;

      let chosenCategory = null;
      if (hhmm === (profile.dailyReminderTime || '19:00')) {
        chosenCategory = todayXp === 0 ? 'passive_aggressive' : 'spicy_slang';
      } else if (stalkerMode && hhmm === '09:30' && todayXp === 0) {
        chosenCategory = 'micro_win';
      } else if (stalkerMode && hhmm === '14:30' && todayXp === 0) {
        chosenCategory = 'balkan_guilt';
      } else if (stalkerMode && hhmm === '22:00' && todayXp === 0) {
        chosenCategory = 'streak_danger';
      }

      if (chosenCategory) {
        lastFiredMinuteRef.current = hhmm;
        const notification = pickDubroNotification({
          category: chosenCategory,
          streak: profile.streak || 1,
        });

        if (isNativeAndroidApp()) {
          sendNativeDubroNotification({
            title: notification.title,
            body: notification.body,
            mood: notification.mood,
            cta: notification.cta,
          });
        } else if (
          isWebNotificationSupported() &&
          window.Notification.permission === 'granted' &&
          'serviceWorker' in navigator
        ) {
          navigator.serviceWorker.ready
            .then((reg) => {
              reg.active?.postMessage({
                type: 'SHOW_DUBRO_NOTIFICATION',
                notification,
              });
            })
            .catch(() => {});
        }
      }
    }, 30000);

    return () => clearInterval(timer);
  }, [
    profile?.notificationsEnabled,
    profile?.dailyReminderTime,
    profile?.stalkerMode,
    profile?.streak,
    todayActivity?.xp,
  ]);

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

  if (pathname === '/widget') {
    return <>{ready ? children : null}</>;
  }

  const isLessonScreen = pathname?.startsWith('/lesson/');

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex flex-col items-center bg-[#E9F0F7] dark:bg-[#060B19]">
      <div className="w-full max-w-lg min-h-screen overflow-x-hidden flex flex-col bg-[#F4F8FB] dark:bg-[#0B132B] shadow-2xl relative">
        {!isLessonScreen && (
          <header
            className="sticky top-0 z-30 backdrop-blur-md bg-[#F4F8FB]/95 dark:bg-[#0B132B]/95 border-b-2 border-slate-200/90 dark:border-slate-800 px-3 pb-2.5 pt-2.5"
            style={
              !isNativeAndroidApp()
                ? { paddingTop: 'max(0.65rem, env(safe-area-inset-top))' }
                : undefined
            }
          >
            <div className="flex items-center justify-between gap-1.5 max-w-full">
              <div className="flex items-center gap-1.5 min-w-0">
                <Link href="/" className="flex items-center gap-1.5 shrink-0 p-0.5">
                  <BrandLogo size={32} />
                </Link>
                <button
                  onClick={toggleRegional}
                  className="stat-pill text-[11px] px-2.5 min-h-[36px]"
                  title="Cambia modalità Croazia (HR) / Confronto Balcanico (BCS)"
                >
                  <span>{profile?.regionalMode === 'BCS' ? '🇭🇷🇷🇸 BCS' : '🇭🇷 HR'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="stat-pill text-[#FF5A36] min-h-[36px]" title="Serie giornaliera">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  <span>{profile?.streak || 1}</span>
                </div>

                <div className="stat-pill text-[#1CB0F6] min-h-[36px]" title="Gemme">
                  <Gem className="w-3.5 h-3.5 fill-current" />
                  <span>{profile?.gems ?? 150}</span>
                </div>

                <Link
                  href="/stats"
                  onClick={() => playPopSound()}
                  className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border-2 border-b-[3px] transition-all ${
                    pathname === '/stats'
                      ? 'bg-[#FFC800] text-[#1E293B] border-[#CC9200]'
                      : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                  title="Statistiche"
                >
                  <BarChart3 className="w-4 h-4" />
                </Link>

                <button
                  onClick={toggleSound}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-white dark:bg-[#16213E] border-2 border-b-[3px] border-slate-200 dark:border-slate-700"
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
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-white dark:bg-[#16213E] border-2 border-b-[3px] border-slate-200 dark:border-slate-700"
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
                  className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border-2 border-b-[3px] transition-all ${
                    pathname === '/settings'
                      ? 'bg-[#00C4B4] text-white border-[#028090]'
                      : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                  aria-label="Impostazioni, Notifiche & Widget Xiaomi"
                >
                  <Settings className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </header>
        )}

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
                    pathname === '/audio-walk' ||
                    pathname === '/podcast' ||
                    pathname === '/music');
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
