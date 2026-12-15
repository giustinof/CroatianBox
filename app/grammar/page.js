'use client';

import React, { useState } from 'react';
import {
  PenTool,
  HelpCircle,
  CheckCircle2,
  Volume2,
  ArrowLeft,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { GRAMMAR_GYM_TOPICS, CROATIAN_SPECIAL_CHARS } from '@/lib/foundationsData';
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
  const [activeTopic, setActiveTopic] = useState(null);
  const [drillIdx, setDrillIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [pickedChoice, setPickedChoice] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState(null); // { ok, accentWarning }
  const [completedTopics, setCompletedTopics] = useState({});

  const openTopic = (topic) => {
    playPopSound();
    setActiveTopic(topic);
    setDrillIdx(0);
    setTyped('');
    setPickedChoice(null);
    setShowHint(false);
    setResult(null);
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

    // Writing Pattern Check
    const cleanUser = normalizeForWritingCheck(typed);
    const cleanTarget = normalizeForWritingCheck(currentDrill.answerHr);

    if (cleanUser === cleanTarget) {
      setResult({ ok: true, accentWarning: false });
      playCorrectSound();
      speakText(currentDrill.answerHr, { lang: 'hr-HR', rate: 0.95 });
      recordSkillOutcome({ skillId: activeTopic.skillId, isCorrect: true });
    } else if (stripAccentsLoose(typed) === stripAccentsLoose(currentDrill.answerHr)) {
      // Accepted with gentle diacritic reminder!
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
      await recordActivity({ xp: 45, gems: 10, drillMins: 6 });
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

        {/* Rule Formula Reference Card (Always visible so a zero-beginner never feels lost!) */}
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

              {/* 1-Tap Croatian Diacritic Helper Keys */}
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
                    onClick={() => {
                      setResult(null);
                    }}
                    className="btn-neutral text-xs px-3"
                  >
                    <RotateCcw className="w-4 h-4" /> Riprova
                  </button>
                )}
                <button onClick={nextDrill} className="flex-1 btn-green text-xs">
                  {drillIdx + 1 < activeTopic.drills.length
                    ? 'Prossimo Esercizio →'
                    : 'Completa Argomento (+45 XP)'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      <div className="card-surface p-4 bg-gradient-to-r from-[#CE82FF]/15 to-[#1CB0F6]/15 flex items-center gap-3">
        <DubroMascot mood="thinking" size={76} />
        <div className="min-w-0 flex-1">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1CB0F6] text-white text-[10px] font-black uppercase">
            Pattern Recognition & Scrittura Guidata
          </span>
          <h1 className="text-lg font-black leading-tight mt-1">
            Palestra di Grammatica & Scrittura
          </h1>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-300 mt-0.5">
            Regole spiegate da zero per italiani + carrellata di esercizi scritti con tasti croati, aiuti e correzioni istantanee!
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {GRAMMAR_GYM_TOPICS.map((topic) => (
          <div key={topic.id} className="card-surface p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#00C4B4]/15 text-[#00A896] text-[10px] font-black uppercase">
                  {topic.level} · {topic.drills.length} Esercizi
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
              <PenTool className="w-4 h-4" /> Allenati a Scrivere questo Pattern
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
