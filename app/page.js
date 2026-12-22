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
  Unlock,
  Check,
  Star,
  Headphones,
  Sparkles,
  Flame,
  Volume2,
  PenTool,
  BookMarked,
  Award,
  ChevronDown,
  ChevronUp,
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

const PHASE_META = [
  { phase: 0, badge: 'A0 · 25 Lez.', color: 'bg-[#58CC02] border-[#3B8C00]' },
  { phase: 1, badge: 'A1 Esame · 65 Lez.', color: 'bg-[#00C4B4] border-[#028090]', examLevel: 'A1' },
  { phase: 2, badge: 'A2 · 55 Lez.', color: 'bg-[#1CB0F6] border-[#1180B5]', examLevel: 'A2' },
  { phase: 3, badge: 'B1 · 50 Lez.', color: 'bg-[#FF5A36] border-[#C93B1B]', examLevel: 'B1' },
  { phase: 4, badge: 'B2 · 45 Lez.', color: 'bg-[#CE82FF] border-[#8638BD]', examLevel: 'B2' },
  { phase: 5, badge: 'C1 Nativo · 30 Lez.', color: 'bg-[#F59E0B] border-[#B45309]' },
];

export default function HomePage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const units = useLiveQuery(() => (db ? db.units.orderBy('order').toArray() : []), []) || [];
  const todayActivity = useLiveQuery(() => (db ? db.daily_activity.get(getTodayKey()) : null), []);
  const allActivity = useLiveQuery(() => (db ? db.daily_activity.toArray() : []), []) || [];
  const skills = useLiveQuery(() => (db ? db.skill_metrics.toArray() : []), []) || [];

  // Selected Phase Tab & Collapsible Chapters + Free Exploration Toggle
  const [selectedPhase, setSelectedPhase] = useState(null);
  const [openChapters, setOpenChapters] = useState({});
  const [freeExploreMode, setFreeExploreMode] = useState(false);

  // Quick Oral Grammar Drill Modal State
  const [drillOpen, setDrillOpen] = useState(false);
  const [drills, setDrills] = useState([]);
  const [drillError, setDrillError] = useState(null);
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

  const activeUnit = useMemo(() => {
    return units.find((u) => u.unlocked && !u.completed) || units[0];
  }, [units]);

  const effectivePhase = selectedPhase !== null ? selectedPhase : activeUnit?.phase ?? 0;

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

  const currentPhaseGroup = useMemo(
    () => phases.find((p) => p.phase === effectivePhase) || phases[0],
    [phases, effectivePhase]
  );

  const chaptersInPhase = useMemo(() => {
    if (!currentPhaseGroup) return [];
    const chMap = new Map();
    for (const u of currentPhaseGroup.items) {
      const chName = u.chapter || currentPhaseGroup.title;
      if (!chMap.has(chName)) {
        chMap.set(chName, { name: chName, items: [] });
      }
      chMap.get(chName).items.push(u);
    }
    return Array.from(chMap.values());
  }, [currentPhaseGroup]);

  const completedTotal = useMemo(() => units.filter((u) => u.completed).length, [units]);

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

  const weakestSkill = useMemo(() => {
    if (!skills.length) return null;
    return [...skills].sort((a, b) => a.score - b.score)[0];
  }, [skills]);

  const launchOralDrills = async () => {
    playPopSound();
    setDrillOpen(true);
    setDrillLoading(true);
    setDrillError(null);
    setDrillIdx(0);
    setSpokenText('');
    setDrillAnalysis(null);

    const res = await callCachedAI(
      '/api/ai/drill',
      { focusSkill: weakestSkill?.id || 'cases_core', count: 5 },
      { useCache: false }
    );
    if (res?.offlineFallback && res?.errorInfo) {
      setDrillError(res.errorInfo);
    }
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
      await recordActivity({ xp: 40, gems: 10, drillMins: 5 });
      playCorrectSound();
      setDrillOpen(false);
    }
  };

  const OFFSETS = ['translate-x-0', '-translate-x-7', 'translate-x-0', 'translate-x-7'];
  const phaseMeta = PHASE_META.find((m) => m.phase === effectivePhase) || PHASE_META[0];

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
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#1CB0F6]/15 text-[#1180B5] dark:text-[#38BDF8]">
                {completedTotal}/{units.length || 270} Lezioni
              </span>
            </div>
            <h1 className="text-base font-black leading-snug mt-1">
              {totalTodayMins >= 35
                ? 'Svaka čast! Obiettivo 35m centrato!'
                : 'Percorso Completo A0 → C1 Nativo (270 Lezioni)'}
            </h1>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              90 lezioni A0+A1 per superare la certificazione ufficiale + 180 lezioni A2→C1!
            </p>
          </div>
        </div>

        {/* Daily 35-Minute Segmented Bar */}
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

      {/* OFFICIAL CERTIFICATION EXAM SIMULATOR BANNER (A1 -> B2) */}
      <Link
        href="/exam"
        onClick={() => playPopSound()}
        className="block p-4 rounded-3xl bg-gradient-to-r from-[#0B132B] via-[#1E293B] to-[#028090] text-white border-b-[5px] border-[#080E20] active:translate-y-[2px] transition-all shadow-md"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-block px-2 py-0.5 rounded-full bg-[#FFC800] text-slate-950 text-[10px] font-black uppercase">
              🎓 ESAME UFFICIALE CROATICUM (4 PROVE)
            </span>
            <h2 className="text-sm font-black mt-1">
              Simulatore Certificazione A1 · A2 · B1 · B2
            </h2>
            <p className="text-[11px] font-bold text-white/80 mt-0.5">
              Lettura, Ascolto, Scrittura e Orale corretti dall’Esaminatore AI!
            </p>
          </div>
          <Award className="w-9 h-9 text-[#FFC800] shrink-0" />
        </div>
      </Link>

      {/* LAUNCHPAD: 30 Sounds & 600+ Words + 30-Topic Infinite Grammar Gym */}
      <section className="grid grid-cols-2 gap-2.5">
        <Link
          href="/alphabet"
          onClick={() => playPopSound()}
          className="p-3.5 rounded-3xl bg-[#FFC800] text-[#1E293B] border-2 border-[#E5B400] border-b-[5px] border-b-[#CC9200] active:translate-y-[2px] transition-all flex flex-col justify-between"
        >
          <span className="text-2xl">🔤</span>
          <div className="mt-2">
            <span className="text-[10px] font-black uppercase opacity-80 block">Lessico A0→C1</span>
            <span className="text-sm font-black leading-tight block">
              30 Suoni & 450+ Lemmi (30 Blocchi)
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
            <span className="text-[10px] font-black uppercase opacity-85 block">216+ Drill + AI</span>
            <span className="text-sm font-black leading-tight block">
              30 Capitoli Grammatica & Scrittura
            </span>
          </div>
        </Link>
      </section>

      {/* 3 Circular Gamified Rings + Extra Full-Immersion Power Tools */}
      <section className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          <Link
            href={activeUnit ? `/lesson?u=${activeUnit.id}` : '/lesson?u=a0-01'}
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

        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/audio-walk"
            onClick={() => playPopSound()}
            className="btn-adriatic min-h-[44px] py-2 px-2.5 text-xs"
          >
            <Headphones className="w-4 h-4 shrink-0" />
            <span className="truncate">Podcast AI Studio</span>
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
            <span className="truncate">90+ Slang & Psovke</span>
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

      {/* =====================================================================
          270-UNIT MEGA ROADMAP WITH PHASE SELECTOR & COLLAPSIBLE CHAPTERS
         ===================================================================== */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-black text-sm">Mappa 270 Lezioni (A0 → C1)</h2>
          <button
            onClick={() => {
              playPopSound();
              setFreeExploreMode((v) => !v);
            }}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-black flex items-center gap-1 border-2 ${
              freeExploreMode
                ? 'bg-[#58CC02]/15 border-[#58CC02] text-[#3B8C00] dark:text-[#58CC02]'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
            }`}
          >
            {freeExploreMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {freeExploreMode ? 'Esplora Tutto: ON' : 'Sblocca Tutto'}
          </button>
        </div>

        {/* 6-Phase Selector Grid (3x2, zero horizontal overflow!) */}
        <div className="grid grid-cols-3 gap-1.5">
          {PHASE_META.map((pm) => {
            const pUnits = phases.find((p) => p.phase === pm.phase)?.items || [];
            const pDone = pUnits.filter((u) => u.completed).length;
            const isSelected = effectivePhase === pm.phase;
            return (
              <button
                key={pm.phase}
                onClick={() => {
                  playPopSound();
                  setSelectedPhase(pm.phase);
                }}
                className={`p-2 rounded-2xl border-2 border-b-4 text-left transition-all min-w-0 ${
                  isSelected
                    ? `${pm.color} text-white`
                    : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
                }`}
              >
                <span className="text-[10px] font-black block truncate">{pm.badge}</span>
                <span
                  className={`text-[10px] font-extrabold block ${
                    isSelected ? 'text-white/90' : 'text-slate-400'
                  }`}
                >
                  {pDone}/{pUnits.length} fatte
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Phase Banner + Direct Official Exam Link */}
        {currentPhaseGroup && (
          <div className={`p-4 rounded-3xl ${phaseMeta.color} border-b-[5px] text-white shadow-sm space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider bg-black/15 px-2.5 py-0.5 rounded-full">
                {phaseMeta.badge} · {chaptersInPhase.length} Capitoli
              </span>
              {phaseMeta.examLevel && (
                <Link
                  href="/exam"
                  onClick={() => playPopSound()}
                  className="px-2.5 py-1 rounded-xl bg-[#FFC800] text-slate-950 text-[10px] font-black flex items-center gap-1 shrink-0"
                >
                  <Award className="w-3.5 h-3.5" /> Esame {phaseMeta.examLevel} →
                </Link>
              )}
            </div>
            <h3 className="text-base font-black leading-snug">{currentPhaseGroup.title}</h3>
          </div>
        )}

        {/* Thematic Chapters Accordion with Winding Duolingo Nodes */}
        <div className="space-y-3.5">
          {chaptersInPhase.map((ch, chIdx) => {
            const hasActiveUnit = ch.items.some((u) => u.id === activeUnit?.id);
            const isExplicit = openChapters[ch.name];
            const isExpanded =
              isExplicit !== undefined ? isExplicit : hasActiveUnit || chIdx === 0;
            const chDone = ch.items.filter((u) => u.completed).length;

            return (
              <div key={ch.name} className="card-surface overflow-hidden">
                <button
                  onClick={() => {
                    playPopSound();
                    setOpenChapters((prev) => ({ ...prev, [ch.name]: !isExpanded }));
                  }}
                  className="w-full p-3.5 flex items-center justify-between gap-2 text-left bg-slate-50/80 dark:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase text-[#00A896] block">
                      Capitolo {chIdx + 1} · {chDone}/{ch.items.length} completate
                    </span>
                    <h4 className="text-sm font-black truncate">{ch.name}</h4>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {chDone === ch.items.length && ch.items.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#58CC02] text-white text-[10px] font-black">
                        100% ✓
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="flex flex-col items-center py-5 space-y-5 border-t border-slate-100 dark:border-slate-800">
                    {ch.items.map((unit, idx) => {
                      const offsetClass = OFFSETS[idx % OFFSETS.length];
                      const isCurrent = activeUnit?.id === unit.id;
                      const canOpen =
                        freeExploreMode ||
                        unit.unlocked ||
                        unit.completed ||
                        unit.phase === 0;

                      return (
                        <div
                          key={unit.id}
                          className={`flex flex-col items-center transition-transform ${offsetClass}`}
                        >
                          <Link
                            href={canOpen ? `/lesson?u=${unit.id}` : '#'}
                            onClick={(e) => {
                              if (!canOpen) {
                                e.preventDefault();
                                setFreeExploreMode(true);
                              }
                              playPopSound();
                            }}
                            className="group flex flex-col items-center focus:outline-none"
                          >
                            <div className="relative">
                              {isCurrent && (
                                <motion.div
                                  animate={{ y: [0, -5, 0] }}
                                  transition={{ repeat: Infinity, duration: 1.4 }}
                                  className="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-2xl bg-white dark:bg-[#16213E] text-[#58CC02] border-2 border-slate-200 dark:border-slate-700 font-black text-[11px] shadow-md z-10"
                                >
                                  CONTINUA QUI!
                                </motion.div>
                              )}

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
                                  className={`w-[72px] h-[72px] rounded-full flex items-center justify-center border-b-[6px] transition-all active:translate-y-[3px] active:border-b-[2px] shadow-md ${
                                    unit.completed
                                      ? 'bg-[#FFC800] border-[#CC9200] text-[#1E293B]'
                                      : canOpen
                                      ? `${phaseMeta.color} text-white`
                                      : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                                  }`}
                                >
                                  {unit.completed ? (
                                    <Check className="w-8 h-8 stroke-[3]" />
                                  ) : canOpen ? (
                                    <Star className="w-7 h-7 fill-current" />
                                  ) : (
                                    <Lock className="w-6 h-6" />
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="mt-1.5 w-[205px] text-center px-2.5 py-1.5 rounded-2xl bg-white dark:bg-[#16213E] border-2 border-slate-200 dark:border-slate-700">
                              <span className="text-[10px] font-black uppercase text-slate-400 block">
                                Lezione {unit.order}/270 · {unit.cefr}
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
                )}
              </div>
            );
          })}
        </div>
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
                <Sparkles className="w-3.5 h-3.5" /> Drill Orale AI ({drillIdx + 1}/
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
                  Generazione drill adattivi Gemini 3.5...
                </p>
              </div>
            ) : drillError && !drills.length ? (
              <div className="p-3.5 rounded-2xl bg-[#FF5A36]/15 border-2 border-[#FF5A36] text-xs font-bold space-y-1">
                <p className="font-black text-[#FF5A36]">⚠️ {drillError.titleIt}</p>
                <p>{drillError.detailIt}</p>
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
                    onClick={() =>
                      speakText(drills[drillIdx].targetHr, { lang: 'hr-HR', rate: 0.88 })
                    }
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
                  {drillIdx + 1 < drills.length ? 'Prossimo →' : 'Completa (+40 XP)'}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
