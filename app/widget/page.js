'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { Flame, Zap, Play } from 'lucide-react';
import { db, getTodayKey } from '@/lib/db';
import DubroMascot from '@/components/DubroMascot';

/**
 * Edge-to-Edge Live Home Screen Widget View (/widget)
 * Designed specifically to sit inside a 4x2 or 2x2 Android / Xiaomi 17T Pro Home Screen Web Widget!
 * Tapping anywhere launches CroatianBox immediately to save the streak.
 */
export default function XiaomiLiveHomeWidgetPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const today = useLiveQuery(() => (db ? db.daily_activity.get(getTodayKey()) : null), []);
  const allActivity = useLiveQuery(() => (db ? db.daily_activity.toArray() : []), []) || [];

  const streak = profile?.streak ?? 1;
  const xp = profile?.xp ?? 0;
  const todayMins = Math.round(
    (today?.readingMins || 0) + (today?.roleplayMins || 0) + (today?.drillMins || 0)
  );
  const isSavedToday = todayMins >= 5 || (today?.xp || 0) > 0;

  const hour = new Date().getHours();
  const mood = isSavedToday
    ? 'sunglasses'
    : hour >= 19
    ? 'angry'
    : hour >= 14
    ? 'shocked'
    : 'happy';

  const bgGradient = isSavedToday
    ? 'from-[#00C4B4] to-[#028090]'
    : hour >= 19
    ? 'from-[#FF4B4B] to-[#991B1B]'
    : hour >= 14
    ? 'from-[#FF5A36] to-[#C93B1B]'
    : 'from-[#1CB0F6] to-[#028090]';

  const statusQuote = isSavedToday
    ? 'Svaka čast! La fiamma oggi è salva!'
    : hour >= 19
    ? 'Dubro ti fissa. Salva la serie ADESSO!'
    : hour >= 14
    ? 'Non dimenticarti i 2 min di Croato!'
    : 'Dobar dan! Facciamo 1 lezione rapida?';

  // Last 7 days mini-pills (L M M G V S D)
  const weekDays = useMemo(() => {
    const map = new Map(allActivity.map((a) => [a.date, a.xp || 0]));
    const labels = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      arr.push({
        key,
        dayLetter: labels[d.getDay()],
        done: (map.get(key) || 0) > 0,
        isToday: i === 0,
      });
    }
    return arr;
  }, [allActivity]);

  return (
    <Link
      href="/"
      className={`w-screen h-screen min-h-[170px] bg-gradient-to-br ${bgGradient} text-white p-4 flex items-center justify-between gap-3 select-none overflow-hidden`}
    >
      {/* Left: Dubro Dynamic Mood Face */}
      <div className="shrink-0 flex flex-col items-center">
        <DubroMascot mood={mood} size={96} className="drop-shadow-lg" />
      </div>

      {/* Right: Big Duolingo-Style Streak Counter + 7-Day Tracker */}
      <div className="flex-1 min-w-0 flex flex-col justify-center space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <Flame className="w-7 h-7 text-[#FFC800] fill-[#FFC800] shrink-0 self-center" />
            <span className="text-4xl font-black leading-none tracking-tight">{streak}</span>
            <span className="text-xs font-black uppercase opacity-90">
              {streak === 1 ? 'Giorno' : 'Giorni'}
            </span>
          </div>

          <span className="px-2.5 py-0.5 rounded-full bg-black/25 text-[#FFC800] text-[10px] font-black flex items-center gap-1 shrink-0">
            <Zap className="w-3 h-3 fill-current" /> {xp} XP
          </span>
        </div>

        <p className="text-xs font-black leading-snug line-clamp-2">{statusQuote}</p>

        {/* 7-Day Mini Flame Pills */}
        <div className="grid grid-cols-7 gap-1 max-w-[230px]">
          {weekDays.map((wd) => (
            <div
              key={wd.key}
              className={`rounded-lg py-1 flex flex-col items-center justify-center text-[10px] font-black ${
                wd.done
                  ? 'bg-[#FFC800] text-[#0F172A]'
                  : wd.isToday
                  ? 'bg-white/25 text-white ring-2 ring-[#FFC800]'
                  : 'bg-black/20 text-white/70'
              }`}
            >
              <span>{wd.dayLetter}</span>
            </div>
          ))}
        </div>

        {/* Mini CTA Pill */}
        <div className="pt-0.5">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-[#0F172A] font-black text-[11px] shadow">
            <Play className="w-3 h-3 fill-current text-[#58CC02]" />
            {isSavedToday ? `Oggi: ${todayMins}/35m ✓` : 'Tocca e salva la Streak'}
          </span>
        </div>
      </div>
    </Link>
  );
}
