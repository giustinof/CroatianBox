'use client';

import React, { useMemo, useState } from 'react';
import {
  PenTool,
  HelpCircle,
  CheckCircle2,
  Volume2,
  ArrowLeft,
  Sparkles,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { GRAMMAR_GYM_TOPICS, CROATIAN_SPECIAL_CHARS } from '@/lib/foundationsData';
import { EXTRA_GRAMMAR_GYM_TOPICS } from '@/lib/megaExpansionData';
import { callCachedAI } from '@/lib/aiClient';
import { speakText } from '@/lib/speech';
import { recordActivity } from '@/lib/db';
import { recordSkillOutcome } from '@/lib/adaptiveEngine';
import {
  playCorrectSound,
  playErrorSound,
  playPopSound,
  playStreakFanfare,
} from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

const ALL_GRAMMAR_TOPICS = [...GRAMMAR_GYM_TOPICS, ...EXTRA_GRAMMAR_GYM_TOPICS];

const LEVEL_FILTERS = [
  { id: 'ALL', label: 'Tutti (24)' },
  { id: 'A1', label: 'Zero & A1' },
  { id: 'A2', label: 'A2 Motore' },
  { id: 'B1', label: 'B1 Fluidità' },
  { id: 'B2C1', label: 'B2-C1 Nativo' },
];

export function normalizeForWritingCheck(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[.,!?"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripAccentsLoose(str) {
  return normalizeForWritingCheck(str)
    .replace(/[čć]/g, 'c')
    .replace(/đ/g, 'd')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z');
}

export default function GrammarWritingGymPage() {
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [activeTopic, setActiveTopic] = useState(null);
  const [drillIdx, setDrillIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [pickedChoice, setPickedChoice] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState(null); // { ok, accentWarning }
  const [completedTopics, setCompletedTopics] = useState({});

  // Infinite AI Drill Generator state (both per-topic & custom prompt)
  const [customAiTopic, setCustomAiTopic] = useState('');
  const [loadingAiDrills, setLoadingAiDrills] = useState(false);
  const [aiError, setAiError] = useState(null);

  const totalDrillsCount = useMemo(
    () => ALL_GRAMMAR_TOPICS.reduce((acc, t) => acc + t.drills.length, 0),
    []
  );

  const filteredTopics = useMemo(() => {
    if (levelFilter === 'ALL') return ALL_GRAMMAR_TOPICS;
    return ALL_GRAMMAR_TOPICS.filter((t) => {
      const lv = t.level || '';
      if (levelFilter === 'A1') return lv.includes('A1') && !lv.includes('A2');
      if (levelFilter === 'A2') return lv.includes('A2');
      if (levelFilter === 'B1') return lv.includes('B1') && !lv.includes('B2');
      return lv.includes('B2') || lv.includes('C1');
    });
  }, [levelFilter]);

  const openTopic = (topic) => {
    playPopSound();
    setAiError(null);
    setActiveTopic(topic);
    setDrillIdx(0);
    setTyped('');
    setPickedChoice(null);
    setShowHint(false);
    setResult(null);
  };

  const generateInfiniteAiDrills = async (topicTitleToGenerate, baseTopic = null) => {
    if (!topicTitleToGenerate.trim() || loadingAiDrills) return;
    playPopSound();
    setLoadingAiDrills(true);
    setAiError(null);

    const res = await callCachedAI(
      '/api/ai/drill',
      {
        topicTitle: topicTitleToGenerate.trim(),
        focusSkill: baseTopic?.skillId || 'cases_core',
        count: 6,
      },
      { useCache: false }
    );

    setLoadingAiDrills(false);

    if (res?.offlineFallback && res?.errorInfo) {
      setAiError(res.errorInfo);
      return;
    }

    const aiList = (res?.drills || []).map((d) => ({
      type: 'write',
      promptIt: `⚡ AI Drill: scrivi in croato "${d.promptIt}"`,
      hintIt: d.grammarHint || `Inizia con "${(d.targetHr || '').split(' ').slice(0, 2).join(' ')}..."`,
      answerHr: d.targetHr,
      explanationIt: `${d.grammarHint || ''}${
        d.targetSrb && d.targetSrb !== d.targetHr ? ` · Variante SRB: "${d.targetSrb}"` : ''
      }`,
    }));

    if (!aiList.length) return;

    if (baseTopic) {
      const merged = {
        ...baseTopic,
        drills: [...baseTopic.drills, ...aiList],
      };
      setActiveTopic(merged);
      setDrillIdx(baseTopic.drills.length);
      setTyped('');
      setPickedChoice(null);
      setShowHint(false);
      setResult(null);
    } else {
      openTopic({
        id: `ai-custom-${Date.now()}`,
        level: 'AI Infinita · Su Misura',
        title: `⚡ Sessione AI: ${topicTitleToGenerate.trim()}`,
        skillId: 'cases_core',
        summaryIt:
          'Batteria di 6 esercizi grammaticali nuovi generati istantaneamente da Gemini 3.5 sul tuo argomento personalizzato.',
        formula: 'Usa gli accenti croati qui sotto o clicca "Aiuto" se hai un dubbio!',
        drills: aiList,
      });
    }
    playCorrectSound();
  };

  const insertChar = (ch) => {
    playPopSound();
    setTyped((prev) => prev + ch);
  };

  const currentDrill = activeTopic ? activeTopic.drills[drillIdx] : null;

  const checkAnswer = () => {
    if (!currentDrill) return;
    if (currentDrill.type === 'choice') {
      if (pickedChoice === null) return;
      const ok = pickedChoice === currentDrill.correctIndex;
      setResult({ ok, accentWarning: false });
      if (ok) playCorrectSound();
      else playErrorSound();
      recordSkillOutcome({ skillId: activeTopic.skillId, isCorrect: ok });
      return;
    }

    const cleanUser = normalizeForWritingCheck(typed);
    const cleanTarget = normalizeForWritingCheck(currentDrill.answerHr);

    if (cleanUser === cleanTarget) {
      setResult({ ok: true, accentWarning: false });
      playCorrectSound();
      speakText(currentDrill.answerHr, { lang: 'hr-HR', rate: 0.95 });
      recordSkillOutcome({ skillId: activeTopic.skillId, isCorrect: true });
    } else if (stripAccentsLoose(typed) === stripAccentsLoose(currentDrill.answerHr)) {
      setResult({ ok: true, accentWarning: true });
      playCorrectSound();
      speakText(currentDrill.answerHr, { lang: 'hr-HR', rate: 0.95 });
      recordSkillOutcome({ skillId: activeTopic.skillId, isCorrect: true });
    } else {
      setResult({ ok: false, accentWarning: false });
      playErrorSound();
      recordSkillOutcome({
        skillId: activeTopic.skillId,
        isCorrect: false,
        missedPhrase: currentDrill.answerHr,
      });
    }
  };

  const nextDrill = async () => {
    playPopSound();
    if (drillIdx + 1 < activeTopic.drills.length) {
      setDrillIdx(drillIdx + 1);
      setTyped('');
      setPickedChoice(null);
      setShowHint(false);
      setResult(null);
    } else {
      playStreakFanfare();
      await recordActivity({ xp: 50, gems: 12, drillMins: 7 });
      setCompletedTopics((prev) => ({ ...prev, [activeTopic.id]: true }));
      setActiveTopic(null);
    }
  };

  if (activeTopic && currentDrill) {
    return (
      <div className="space-y-4 max-w-full overflow-x-hidden">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setActiveTopic(null)}
            className="btn-neutral px-3 min-h-[40px] text-xs"
          >
            <ArrowLeft className="w-4 h-4" /> Argomenti
          </button>
          <span className="stat-pill text-[#00A896]">
            Esercizio {drillIdx + 1}/{activeTopic.drills.length}
          </span>
        </div>

        {/* Rule Formula Reference Card */}
        <div className="card-surface p-4 bg-gradient-to-r from-[#1CB0F6]/10 to-[#00C4B4]/10 border-2 border-[#1CB0F6]/40 space-y-1.5">
          <span className="text-[10px] font-black uppercase text-[#1180B5] dark:text-[#38BDF8]">
            📐 Regola & Pattern Visivo — {activeTopic.title}
          </span>
          <p className="text-xs font-bold leading-relaxed">{activeTopic.summaryIt}</p>
          <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/70 text-xs font-black text-[#00A896]">
            {activeTopic.formula}
          </div>
        </div>

        {/* Interactive Writing / Pattern Card */}
        <div className="card-surface p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-black">{currentDrill.promptIt}</h2>
            {currentDrill.hintIt && (
              <button
                onClick={() => {
                  playPopSound();
                  setShowHint(!showHint);
                }}
                className="px-2.5 py-1 rounded-xl bg-[#FFC800]/20 text-[#B45309] dark:text-[#FFC800] text-xs font-black flex items-center gap-1 shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Aiuto
              </button>
            )}
          </div>

          {showHint && currentDrill.hintIt && (
            <div className="p-2.5 rounded-2xl bg-[#FFC800]/15 border border-[#FFC800] text-xs font-extrabold">
              💡 Suggerimento: <strong>{currentDrill.hintIt}</strong>
            </div>
          )}

          {currentDrill.type === 'write' ? (
            <div className="space-y-2.5">
              <input
                type="text"
                value={typed}
                disabled={Boolean(result)}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && typed.trim() && !result) checkAnswer();
                }}
                placeholder="Scrivi qui in croato..."
                className="duo-input"
              />

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-black text-slate-400 mr-1">Lettere HR:</span>
                {CROATIAN_SPECIAL_CHARS.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    disabled={Boolean(result)}
                    onClick={() => insertChar(ch)}
                    className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 border-b-4 font-black text-sm active:translate-y-[2px]"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {currentDrill.options.map((opt, idx) => (
                <button
                  key={idx}
                  disabled={Boolean(result)}
                  onClick={() => {
                    playPopSound();
                    setPickedChoice(idx);
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border-2 border-b-4 font-extrabold text-sm transition-all ${
                    pickedChoice === idx
                      ? 'bg-[#1CB0F6]/15 border-[#1CB0F6] text-[#1180B5] dark:text-[#38BDF8]'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {!result ? (
            <button
              onClick={checkAnswer}
              disabled={
                (currentDrill.type === 'write' && !typed.trim()) ||
                (currentDrill.type === 'choice' && pickedChoice === null)
              }
              className="w-full btn-green disabled:opacity-40"
            >
              Controlla Pattern
            </button>
          ) : (
            <div
              className={`p-4 rounded-2xl border-2 space-y-2.5 ${
                result.ok
                  ? 'bg-[#58CC02]/15 border-[#58CC02]'
                  : 'bg-[#FF5A36]/15 border-[#FF5A36]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-black text-sm flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5" />
                  {result.ok
                    ? result.accentWarning
                      ? 'Corretto! (Occhio solo agli accenti č/ć/š/ž)'
                      : 'Perfetto! Pattern centrato!'
                    : 'Confronta con la forma corretta:'}
                </span>
                {currentDrill.answerHr && (
                  <button
                    onClick={() => speakText(currentDrill.answerHr, { lang: 'hr-HR', rate: 0.9 })}
                    className="p-2 rounded-xl bg-[#00C4B4] text-white"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {currentDrill.answerHr && (
                <p className="text-sm font-black">
                  Forma esatta: <span className="text-[#00A896]">"{currentDrill.answerHr}"</span>
                </p>
              )}

              <p className="text-xs font-bold">{currentDrill.explanationIt}</p>

              <div className="flex gap-2">
                {!result.ok && (
                  <button
                    onClick={() => setResult(null)}
                    className="btn-neutral text-xs px-3"
                  >
                    <RotateCcw className="w-4 h-4" /> Riprova
                  </button>
                )}
                <button onClick={nextDrill} className="flex-1 btn-green text-xs">
                  {drillIdx + 1 < activeTopic.drills.length
                    ? 'Prossimo Esercizio →'
                    : 'Completa Argomento (+50 XP)'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 1-Tap Infinite AI Extension inside any open topic! */}
        {aiError && (
          <div className="p-3 rounded-2xl bg-[#FF5A36]/15 border-2 border-[#FF5A36] text-xs font-bold">
            <span className="font-black text-[#FF5A36] flex items-center gap-1">
              <AlertTriangle className="w-4 h-4" /> {aiError.titleIt}
            </span>
            <p className="mt-0.5">{aiError.detailIt}</p>
          </div>
        )}

        <button
          onClick={() => generateInfiniteAiDrills(activeTopic.title, activeTopic)}
          disabled={loadingAiDrills}
          className="w-full btn-spicy text-xs"
        >
          <Sparkles className="w-4 h-4" />
          {loadingAiDrills
            ? 'Generazione 6 nuovi esercizi AI in corso...'
            : '⚡ Aggiungi altri 6 Esercizi AI Inediti su questo Argomento!'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      <div className="card-surface p-4 bg-gradient-to-r from-[#CE82FF]/15 to-[#1CB0F6]/15 flex items-center gap-3">
        <DubroMascot mood="thinking" size={76} />
        <div className="min-w-0 flex-1">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1CB0F6] text-white text-[10px] font-black uppercase">
            {ALL_GRAMMAR_TOPICS.length} Capitoli · {totalDrillsCount}+ Drill + AI Infinita
          </span>
          <h1 className="text-lg font-black leading-tight mt-1">
            Mega-Palestra di Grammatica (A0 → C1)
          </h1>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-300 mt-0.5">
            Tutti i casi singolari e plurali, aspetto verbale, catena dei 6 clitici, condizionali, gerundi B2 e finezze C1!
          </p>
        </div>
      </div>

      {/* Custom Infinite AI Grammar Drill Generator on ANY rule */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          generateInfiniteAiDrills(customAiTopic, null);
        }}
        className="card-surface p-3.5 border-2 border-[#CE82FF]/50 space-y-2.5"
      >
        <span className="text-[11px] font-black uppercase text-[#8638BD] dark:text-[#CE82FF] flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5" /> Generatore AI Infinito su Qualsiasi Regola
        </span>
        <div className="flex gap-2">
          <input
            type="text"
            value={customAiTopic}
            onChange={(e) => setCustomAiTopic(e.target.value)}
            placeholder="Es: Genitivo plurale con numeri, Clitici al passato, Gerundi B2..."
            className="duo-input text-xs flex-1"
          />
          <button
            type="submit"
            disabled={!customAiTopic.trim() || loadingAiDrills}
            className="btn-spicy text-xs px-3.5 shrink-0 disabled:opacity-40"
          >
            {loadingAiDrills ? 'AI...' : 'Genera 6 →'}
          </button>
        </div>
        {aiError && (
          <p className="text-xs font-bold text-[#FF5A36]">
            ⚠️ {aiError.titleIt}: {aiError.detailIt}
          </p>
        )}
      </form>

      {/* Level Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {LEVEL_FILTERS.map((lf) => (
          <button
            key={lf.id}
            onClick={() => {
              playPopSound();
              setLevelFilter(lf.id);
            }}
            className={`px-3 py-1.5 rounded-2xl text-[11px] font-black border-2 transition-all ${
              levelFilter === lf.id
                ? 'bg-[#1CB0F6] text-white border-[#1180B5]'
                : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
            }`}
          >
            {lf.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filteredTopics.map((topic) => (
          <div key={topic.id} className="card-surface p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#00C4B4]/15 text-[#00A896] text-[10px] font-black uppercase">
                  {topic.level} · {topic.drills.length} Esercizi + AI
                </span>
                <h2 className="text-base font-black mt-1">{topic.title}</h2>
              </div>
              {completedTopics[topic.id] && (
                <span className="stat-pill text-[#58CC02]">✓ Fatto</span>
              )}
            </div>

            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
              {topic.summaryIt}
            </p>

            <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-xs font-black text-[#1180B5] dark:text-[#38BDF8]">
              ⚡ {topic.formula}
            </div>

            <button onClick={() => openTopic(topic)} className="w-full btn-sky text-xs">
              <PenTool className="w-4 h-4" /> Allenati su questi {topic.drills.length} Pattern
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
