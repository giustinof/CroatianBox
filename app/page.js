'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Mic,
  Zap,
  Lock,
  Check,
  Star,
  Headphones,
  Sparkles,
  Flame,
  Volume2,
  PenTool,
  BookMarked,
} from 'lucide-react';
import { db, getTodayKey, recordActivity } from '@/lib/db';
import { recordSkillOutcome } from '@/lib/adaptiveEngine';
import { callCachedAI } from '@/lib/aiClient';
import { speakText, startSpeechRecognition, analyzeShadowing } from '@/lib/speech';
import { playCorrectSound, playErrorSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

function RingBadge({ label, sub, mins, target, color, icon: Icon, onClick }) {
  const pct = Math.min(100, Math.round(((mins || 0) / target) * 100));
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <button
      onClick={onClick}
      className="card-surface p-2.5 flex flex-col items-center text-center active:translate-y-[2px] transition-all min-w-0"
    >
      <div className="relative w-14 h-14 flex items-center justify-center">
        <svg className="w-14 h-14 -rotate-90">
          <circle
            cx="28"
            cy="28"
            r={radius}
            stroke="currentColor"
            strokeWidth="5.5"
            fill="transparent"
            className="text-slate-200 dark:text-slate-700"
          />
          <circle
            cx="28"
            cy="28"
            r={radius}
            stroke={color}
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
      </div>
      <span className="text-[11px] font-black mt-1 leading-tight truncate max-w-full">
        {label}
      </span>
      <span className="text-[10px] font-extrabold text-slate-400">{sub}</span>
    </button>
  );
}

export default function HomePage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const units = useLiveQuery(() => (db ? db.units.orderBy('order').toArray() : []), []) || [];
  const todayActivity = useLiveQuery(() => (db ? db.daily_activity.get(getTodayKey()) : null), []);
  const allActivity = useLiveQuery(() => (db ? db.daily_activity.toArray() : []), []) || [];
  const skills = useLiveQuery(() => (db ? db.skill_metrics.toArray() : []), []) || [];

  // Quick Oral Grammar Drill Modal State
  const [drillOpen, setDrillOpen] = useState(false);
  const [drills, setDrills] = useState([]);
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillLoading, setDrillLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [spokenText, setSpokenText] = useState('');
  const [drillAnalysis, setDrillAnalysis] = useState(null);

  const totalTodayMins = Math.round(
    (todayActivity?.readingMins || 0) +
      (todayActivity?.roleplayMins || 0) +
      (todayActivity?.drillMins || 0)
  );

  const mascotMood =
    totalTodayMins >= 35
      ? 'sunglasses'
      : (profile?.streak || 1) >= 3
      ? 'excited'
      : 'happy';

  const phases = useMemo(() => {
    const map = new Map();
    for (const u of units) {
      if (!map.has(u.phase)) {
        map.set(u.phase, { phase: u.phase, title: u.phaseTitle, items: [] });
      }
      map.get(u.phase).items.push(u);
    }
    return Array.from(map.values()).sort((a, b) => a.phase - b.phase);
  }, [units]);

  const heatmapDays = useMemo(() => {
    const activityMap = new Map(allActivity.map((a) => [a.date, a]));
    const days = [];
    for (let i = 89; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const rec = activityMap.get(key);
      days.push({ date: key, xp: rec?.xp || 0 });
    }
    return days;
  }, [allActivity]);

  const activeUnit = useMemo(() => {
    return units.find((u) => u.unlocked && !u.completed) || units[0];
  }, [units]);

  const weakestSkill = useMemo(() => {
    if (!skills.length) return null;
    return [...skills].sort((a, b) => a.score - b.score)[0];
  }, [skills]);

  const launchOralDrills = async () => {
    playPopSound();
    setDrillOpen(true);
    setDrillLoading(true);
    setDrillIdx(0);
    setSpokenText('');
    setDrillAnalysis(null);

    const res = await callCachedAI(
      '/api/ai/drill',
      { focusSkill: weakestSkill?.id || 'cases_core' },
      { useCache: false }
    );
    setDrills(res?.drills || []);
    setDrillLoading(false);
  };

  const handleDrillMic = () => {
    const current = drills[drillIdx];
    if (!current || listening) return;
    setListening(true);
    setSpokenText('');
    setDrillAnalysis(null);

    startSpeechRecognition({
      lang: 'hr-HR',
      interimResults: true,
      onResult: ({ transcript, isFinal }) => {
        setSpokenText(transcript);
        if (isFinal) {
          const res = analyzeShadowing(current.targetHr, transcript);
          setDrillAnalysis(res);
          const ok = res.accuracy >= 65;
          if (ok) playCorrectSound();
          else playErrorSound();
          recordSkillOutcome({
            skillId: current.skillId,
            isCorrect: ok,
            missedPhrase: ok ? null : current.targetHr,
          });
        }
      },
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    });
  };

  const nextDrill = async () => {
    if (drillIdx + 1 < drills.length) {
      setDrillIdx(drillIdx + 1);
      setSpokenText('');
      setDrillAnalysis(null);
    } else {
      await recordActivity({ xp: 35, gems: 10, drillMins: 5 });
      playCorrectSound();
      setDrillOpen(false);
    }
  };

  // Safe mobile winding offsets (max ±28px so 375px screens NEVER overflow!)
  const OFFSETS = ['translate-x-0', '-translate-x-7', 'translate-x-0', 'translate-x-7'];

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden">
      {/* Playful Mascot Welcome Card + Chunky Level Progress Bar */}
      <section className="card-surface p-4">
        <div className="flex items-center gap-3">
          <DubroMascot mood={mascotMood} size={84} />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#58CC02] text-white">
                Livello {profile?.cefr || 'A0'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#FFC800]/25 text-[#B45309] dark:text-[#FFC800]">
                {profile?.xp || 0} XP
              </span>
            </div>
            <h1 className="text-base font-black leading-snug mt-1">
              {totalTodayMins >= 35
                ? 'Svaka čast! Obiettivo 35m centrato!'
                : 'Bok! Impariamo il Croato passo dopo passo!'}
            </h1>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              Dalle singole lettere Gajica fino alle chiacchiere vere al bar!
            </p>
          </div>
        </div>

        {/* Playful Segmented Progress Bar (Reference Image 1 & 2 style) */}
        <div className="mt-3.5">
          <div className="flex justify-between text-[11px] font-black text-slate-400 mb-1">
            <span>Obiettivo Giornaliero (35 min)</span>
            <span className="text-[#58CC02]">{totalTodayMins}/35 min</span>
          </div>
          <div className="h-4 rounded-full bg-slate-200 dark:bg-slate-800 p-0.5 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#58CC02] to-[#00C4B4] relative"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, Math.max(10, (totalTodayMins / 35) * 100))}%` }}
            >
              <div className="h-1 bg-white/40 rounded-full mx-2 mt-0.5" />
            </motion.div>
          </div>
        </div>
      </section>

      {/* ZERO-BEGINNER LAUNCHPAD: Sounds/150 Words + Grammar/Writing Gym */}
      <section className="grid grid-cols-2 gap-2.5">
        <Link
          href="/alphabet"
          onClick={() => playPopSound()}
          className="p-3.5 rounded-3xl bg-[#FFC800] text-[#1E293B] border-2 border-[#E5B400] border-b-[5px] border-b-[#CC9200] active:translate-y-[2px] transition-all flex flex-col justify-between"
        >
          <span className="text-2xl">🔤</span>
          <div className="mt-2">
            <span className="text-[10px] font-black uppercase opacity-80 block">Parti da Zero</span>
            <span className="text-sm font-black leading-tight block">
              30 Suoni & Prime 150 Parole
            </span>
          </div>
        </Link>

        <Link
          href="/grammar"
          onClick={() => playPopSound()}
          className="p-3.5 rounded-3xl bg-[#1CB0F6] text-white border-2 border-[#1899D6] border-b-[5px] border-b-[#1180B5] active:translate-y-[2px] transition-all flex flex-col justify-between"
        >
          <PenTool className="w-6 h-6" />
          <div className="mt-2">
            <span className="text-[10px] font-black uppercase opacity-85 block">Pattern & Aiuti</span>
            <span className="text-sm font-black leading-tight block">
              Palestra Scrittura & Grammatica
            </span>
          </div>
        </Link>
      </section>

      {/* 3 Circular Gamified Rings + Extra Power Tools (Slang, Vault, Audio Walk) */}
      <section className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          <Link
            href={activeUnit ? `/lesson/${activeUnit.id}` : '/lesson/u0-1-vocali-lettere-amiche'}
            className="contents"
          >
            <RingBadge
              label="Lezione"
              sub={`${Math.round(todayActivity?.readingMins || 0)}/10m`}
              mins={todayActivity?.readingMins || 0}
              target={10}
              color="#58CC02"
              icon={BookOpen}
              onClick={() => playPopSound()}
            />
          </Link>

          <Link href="/roleplay" className="contents">
            <RingBadge
              label="Roleplay"
              sub={`${Math.round(todayActivity?.roleplayMins || 0)}/15m`}
              mins={todayActivity?.roleplayMins || 0}
              target={15}
              color="#FF5A36"
              icon={Mic}
              onClick={() => playPopSound()}
            />
          </Link>

          <RingBadge
            label="Drill Voce"
            sub={`${Math.round(todayActivity?.drillMins || 0)}/10m`}
            mins={todayActivity?.drillMins || 0}
            target={10}
            color="#FFC800"
            icon={Zap}
            onClick={launchOralDrills}
          />
        </div>

        {/* Secondary Full-Immersion Pill Grid: Podcast AI, Musica BCS, Slang, Vault SRS */}
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/audio-walk"
            onClick={() => playPopSound()}
            className="btn-adriatic min-h-[44px] py-2 px-2.5 text-xs"
          >
            <Headphones className="w-4 h-4 shrink-0" />
            <span className="truncate">Podcast AI (2-10m)</span>
          </Link>
          <Link
            href="/music"
            onClick={() => playPopSound()}
            className="btn-green min-h-[44px] py-2 px-2.5 text-xs"
          >
            <Volume2 className="w-4 h-4 shrink-0" />
            <span className="truncate">Musica & Spotify</span>
          </Link>
          <Link
            href="/slang"
            onClick={() => playPopSound()}
            className="btn-spicy min-h-[42px] py-2 px-2.5 text-xs"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">Slang & Psovke</span>
          </Link>
          <Link
            href="/vault"
            onClick={() => playPopSound()}
            className="btn-neutral min-h-[42px] py-2 px-2.5 text-xs"
          >
            <BookMarked className="w-4 h-4 text-[#00C4B4] shrink-0" />
            <span className="truncate">Vault Flashcard</span>
          </Link>
        </div>
      </section>

      {/* Duolingo-Style Winding Skill Tree (5 Phases: Phase 0 Zero -> Phase 4 B2, 26 Units) */}
      <section className="space-y-7">
        {phases.map((phaseGroup) => {
          const bannerColors =
            phaseGroup.phase === 0
              ? 'bg-[#58CC02] border-[#3B8C00]'
              : phaseGroup.phase === 1
              ? 'bg-[#00C4B4] border-[#028090]'
              : phaseGroup.phase === 2
              ? 'bg-[#1CB0F6] border-[#1180B5]'
              : phaseGroup.phase === 3
              ? 'bg-[#FF5A36] border-[#C93B1B]'
              : 'bg-[#CE82FF] border-[#8638BD]';

          const nodeColor =
            phaseGroup.phase === 0
              ? 'bg-[#58CC02] border-[#3B8C00]'
              : phaseGroup.phase === 1
              ? 'bg-[#00C4B4] border-[#028090]'
              : phaseGroup.phase === 2
              ? 'bg-[#1CB0F6] border-[#1180B5]'
              : phaseGroup.phase === 3
              ? 'bg-[#FF5A36] border-[#C93B1B]'
              : 'bg-[#CE82FF] border-[#8638BD]';

          return (
            <div key={phaseGroup.phase} className="space-y-5">
              {/* Chunky Duolingo Section Header Banner */}
              <div
                className={`p-4 rounded-3xl ${bannerColors} border-b-[5px] text-white shadow-sm`}
              >
                <span className="text-[10px] font-black uppercase tracking-wider bg-black/15 px-2.5 py-0.5 rounded-full">
                  {phaseGroup.phase === 0
                    ? '🌱 Partenza Consigliata da Zero'
                    : `Sezione ${phaseGroup.phase} · ${phaseGroup.items.length} Unità`}
                </span>
                <h3 className="text-base font-black mt-1 leading-snug">{phaseGroup.title}</h3>
              </div>

              {/* Winding Circular Nodes */}
              <div className="flex flex-col items-center py-2 space-y-5">
                {phaseGroup.items.map((unit, idx) => {
                  const offsetClass = OFFSETS[idx % OFFSETS.length];
                  const isCurrent = activeUnit?.id === unit.id;
                  const canOpen = unit.unlocked || unit.completed || unit.phase === 0;

                  return (
                    <div
                      key={unit.id}
                      className={`flex flex-col items-center transition-transform ${offsetClass}`}
                    >
                      <Link
                        href={`/lesson/${unit.id}`}
                        onClick={() => playPopSound()}
                        className="group flex flex-col items-center focus:outline-none"
                      >
                        <div className="relative">
                          {isCurrent && (
                            <motion.div
                              animate={{ y: [0, -5, 0] }}
                              transition={{ repeat: Infinity, duration: 1.4 }}
                              className="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-2xl bg-white dark:bg-[#16213E] text-[#58CC02] border-2 border-slate-200 dark:border-slate-700 font-black text-[11px] shadow-md z-10"
                            >
                              INIZIA!
                            </motion.div>
                          )}

                          {/* Outer Progress Ring Halo like Duolingo 2019 Redesign */}
                          <div
                            className={`p-1.5 rounded-full ${
                              isCurrent
                                ? 'ring-4 ring-[#FFC800] bg-[#FFC800]/15'
                                : unit.completed
                                ? 'bg-[#FFC800]/20'
                                : 'bg-transparent'
                            }`}
                          >
                            <div
                              className={`w-[74px] h-[74px] rounded-full flex items-center justify-center border-b-[6px] transition-all active:translate-y-[3px] active:border-b-[2px] shadow-md ${
                                unit.completed
                                  ? 'bg-[#FFC800] border-[#CC9200] text-[#1E293B]'
                                  : canOpen
                                  ? `${nodeColor} text-white`
                                  : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                              }`}
                            >
                              {unit.completed ? (
                                <Check className="w-9 h-9 stroke-[3]" />
                              ) : canOpen ? (
                                <Star className="w-8 h-8 fill-current" />
                              ) : (
                                <Lock className="w-7 h-7" />
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-1.5 w-[196px] text-center px-2.5 py-1.5 rounded-2xl bg-white dark:bg-[#16213E] border-2 border-slate-200 dark:border-slate-700">
                          <span className="text-[10px] font-black uppercase text-slate-400 block">
                            Unità {unit.order} · {unit.cefr}
                          </span>
                          <span className="text-xs font-black leading-tight block line-clamp-2">
                            {unit.title}
                          </span>
                        </div>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* 90-Day Study Heatmap */}
      <section className="card-surface p-4">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#FF5A36] fill-current" />
            <h3 className="font-black text-sm">Costanza 90 Giorni</h3>
          </div>
          <Link href="/stats" className="text-xs font-black text-[#00A896]">
            Dettagli →
          </Link>
        </div>
        <div
          className="grid gap-1"
          style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
        >
          {heatmapDays.map((d) => {
            const bg =
              d.xp >= 100
                ? 'bg-[#58CC02]'
                : d.xp >= 50
                ? 'bg-[#58CC02]/70'
                : d.xp > 0
                ? 'bg-[#58CC02]/35'
                : 'bg-slate-200 dark:bg-slate-800';
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.xp} XP`}
                className={`aspect-square rounded-[4px] ${bg}`}
              />
            );
          })}
        </div>
      </section>

      {/* Oral Grammar Drill Modal */}
      {drillOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md bg-white dark:bg-[#16213E] rounded-3xl p-5 border-2 border-[#FFC800] shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-full bg-[#FFC800]/25 text-[#B45309] dark:text-[#FFC800] text-xs font-black flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Drill Orale ({drillIdx + 1}/
                {Math.max(1, drills.length)})
              </span>
              <button
                onClick={() => setDrillOpen(false)}
                className="text-xs font-black text-slate-400"
              >
                Chiudi
              </button>
            </div>

            {drillLoading ? (
              <div className="py-10 flex flex-col items-center text-center space-y-2">
                <DubroMascot mood="thinking" size={84} />
                <p className="text-sm font-black animate-pulse">
                  Preparazione drill adattivi...
                </p>
              </div>
            ) : drills[drillIdx] ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800">
                  <span className="text-[11px] font-black uppercase text-slate-400">
                    Dillo a voce alta:
                  </span>
                  <p className="text-base font-black mt-0.5">{drills[drillIdx].promptIt}</p>
                  <p className="text-xs text-[#00A896] font-bold mt-1">
                    💡 {drills[drillIdx].grammarHint}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleDrillMic}
                    className={`flex-1 ${listening ? 'btn-flame animate-pulse' : 'btn-adriatic'}`}
                  >
                    <Mic className="w-5 h-5" />
                    {listening ? 'Ascolto...' : 'Parla ora'}
                  </button>
                  <button
                    onClick={() => speakText(drills[drillIdx].targetHr, { lang: 'hr-HR', rate: 0.88 })}
                    className="btn-neutral px-3.5"
                  >
                    <Volume2 className="w-5 h-5 text-[#00C4B4]" />
                  </button>
                </div>

                {drillAnalysis && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black">
                    Match: {drillAnalysis.accuracy}% — Soluzione: "{drills[drillIdx].targetHr}"
                  </div>
                )}

                <button onClick={nextDrill} className="w-full btn-gold">
                  {drillIdx + 1 < drills.length ? 'Prossimo →' : 'Completa (+35 XP)'}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
