'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Flame,
  Mic,
  Volume2,
  Timer,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Smile,
  Turtle,
} from 'lucide-react';
import { db, recordActivity } from '@/lib/db';
import { recordSkillOutcome } from '@/lib/adaptiveEngine';
import { callCachedAI } from '@/lib/aiClient';
import { speakText, startSpeechRecognition } from '@/lib/speech';
import {
  playErrorSound,
  playPopSound,
  playStreakFanfare,
} from '@/lib/soundEffects';
import { InteractiveSentence } from '@/components/WordInspector';
import DubroMascot from '@/components/DubroMascot';

export default function SurvivalPage() {
  const scenarios = useLiveQuery(() => (db ? db.survival_scenarios.toArray() : []), []) || [];
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);

  // Default to EASY mode so beginners starting from zero feel immediately comfortable!
  const [difficultyTab, setDifficultyTab] = useState('easy'); // 'easy' | 'hardcore'
  const [activeScenario, setActiveScenario] = useState(null);
  const [customInputIt, setCustomInputIt] = useState('');
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [messages, setMessages] = useState([]);
  const [typedFallback, setTypedFallback] = useState('');
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [showTactics, setShowTactics] = useState(true);
  const [resolved, setResolved] = useState(false);
  const [aiError, setAiError] = useState(null);

  const visibleScenarios = useMemo(() => {
    return scenarios.filter((s) =>
      difficultyTab === 'easy' ? s.mode === 'easy' : s.mode !== 'easy'
    );
  }, [scenarios, difficultyTab]);

  useEffect(() => {
    if (!activeScenario || !timerEnabled || resolved) return;
    if (secondsLeft <= 0) {
      playErrorSound();
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [activeScenario, timerEnabled, secondsLeft, resolved]);

  const startScenario = (sc) => {
    playPopSound();
    const isEasy = sc.mode === 'easy';
    setActiveScenario(sc);
    setTimerEnabled(!isEasy);
    setSecondsLeft(sc.timeLimitSec || (isEasy ? 180 : 90));
    setResolved(false);
    setShowTactics(isEasy); // Auto-open helpful phrase lifelines in Easy Mode!
    setTypedFallback('');
    const initialMsg = {
      role: 'model',
      hr: sc.openingHr,
      it: sc.openingIt,
    };
    setMessages([initialMsg]);
    speakText(sc.openingHr, { lang: 'hr-HR', rate: isEasy ? 0.85 : 1.02 });
  };

  const launchCustomScenario = () => {
    if (!customInputIt.trim()) return;
    const isEasy = difficultyTab === 'easy';
    const customSc = {
      id: 'custom-chaos',
      mode: difficultyTab,
      title: isEasy ? 'Scenario Facile Personalizzato' : 'Scenario Hardcore Personalizzato',
      location: isEasy ? 'Croazia · Modalità Guidata' : 'Croazia · Emergenza Live',
      difficulty: isEasy ? 'Facile · Zero/A1' : 'Custom Hardcore',
      timeLimitSec: isEasy ? 180 : 100,
      situationIt: customInputIt.trim(),
      aiPersonaPrompt: isEasy
        ? `Simulazione FACILE, gentile e lenta (livello A0/A1 per principiante assoluto) su questa situazione: "${customInputIt.trim()}". Usa parole semplici e brevi e risolvi positivamente dopo 2 turni.`
        : `Simulazione hardcore ad alta tensione basata su questa situazione: "${customInputIt.trim()}". Parla in croato autentico.`,
      openingHr: isEasy
        ? 'Dobar dan! Izvolite, kako vam mogu pomoći danas?'
        : 'Slušajte me dobro! Što se ovdje dogodilo i kako mislite ovo riješiti?!',
      openingIt: isEasy
        ? 'Buongiorno! Prego, come posso aiutarla oggi?'
        : 'Mi ascolti bene! Cos’è successo qui e come pensa di risolverla?!',
      tacticalPhrases: [
        { hr: 'Dobar dan! Oprostite, trebam malu pomoć, molim vas.', it: 'Buongiorno! Mi scusi, mi serve un piccolo aiuto, per favore.' },
        { hr: 'Govorim malo hrvatski, možete li govoriti polako?', it: 'Parlo un po’ di croato, può parlare piano?' },
      ],
    };
    startScenario(customSc);
  };

  const sendTurn = async (spokenHr) => {
    if (!spokenHr.trim() || !activeScenario) return;
    const isEasy = activeScenario.mode === 'easy';
    const updatedHistory = [...messages, { role: 'user', hr: spokenHr, text: spokenHr }];
    setMessages(updatedHistory);
    setTypedFallback('');
    setSending(true);

    const aiRes = await callCachedAI(
      '/api/ai/roleplay',
      {
        userMessage: spokenHr,
        scenarioPrompt: activeScenario.aiPersonaPrompt,
        history: updatedHistory.map((m) => ({ role: m.role, text: m.hr })),
        isSurvival: true,
      },
      { useCache: false }
    );

    setSending(false);
    if (aiRes?.offlineFallback && aiRes?.errorInfo) {
      setAiError(aiRes.errorInfo);
    } else {
      setAiError(null);
    }

    const botTurn = {
      role: 'model',
      hr: aiRes.replyHr || 'Odlično! Sve je u redu, hvala vam!',
      it: aiRes.replyIt || 'Ottimo! È tutto a posto, grazie!',
      localUpgradeHr: aiRes.localUpgradeHr,
      corrections: aiRes.corrections || [],
    };

    setMessages((prev) => [...prev, botTurn]);
    speakText(botTurn.hr, { lang: 'hr-HR', rate: isEasy ? 0.85 : 1.02 });

    if (aiRes.detectedErrorTag) {
      await recordSkillOutcome({
        tag: aiRes.detectedErrorTag,
        isCorrect: false,
        missedPhrase: aiRes.localUpgradeHr || spokenHr,
      });
    } else {
      await recordSkillOutcome({ skillId: 'cases_core', isCorrect: true });
    }

    const winTurnThreshold = isEasy ? 5 : 7;
    if (aiRes.scenarioResolved || updatedHistory.length >= winTurnThreshold) {
      setResolved(true);
      playStreakFanfare();
      if (db && activeScenario.id !== 'custom-chaos') {
        await db.survival_scenarios.update(activeScenario.id, {
          completedCount: (activeScenario.completedCount || 0) + 1,
        });
      }
      await recordActivity({ xp: isEasy ? 50 : 80, gems: 15, roleplayMins: 6 });
    }
  };

  const handleMicPress = () => {
    if (listening || sending) return;
    setListening(true);
    startSpeechRecognition({
      lang: 'hr-HR',
      interimResults: false,
      onResult: ({ transcript, isFinal }) => {
        if (isFinal && transcript) {
          sendTurn(transcript);
        }
      },
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    });
  };

  if (activeScenario) {
    const isEasy = activeScenario.mode === 'easy';
    return (
      <div className="space-y-4 max-w-full overflow-x-hidden">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setActiveScenario(null)}
            className="btn-neutral px-3 min-h-[40px] text-xs"
          >
            <ArrowLeft className="w-4 h-4" /> Scenari
          </button>

          <button
            onClick={() => setTimerEnabled(!timerEnabled)}
            className={`stat-pill ${
              timerEnabled ? 'text-[#FF5A36]' : 'text-slate-400'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{timerEnabled ? `${secondsLeft}s` : 'Senza Timer (Relax)'}</span>
          </button>
        </div>

        {/* Scenario Banner */}
        <div
          className={`p-4 rounded-3xl text-white space-y-1 border-b-[5px] ${
            isEasy
              ? 'bg-[#58CC02] border-[#3B8C00]'
              : 'bg-[#FF5A36] border-[#C93B1B]'
          }`}
        >
          <span className="text-[10px] font-black uppercase bg-black/15 px-2 py-0.5 rounded-full">
            {isEasy ? '🌱 Modalità Facile Guidata' : '🔥 Modalità Hardcore'} · {activeScenario.location}
          </span>
          <h1 className="text-base font-black pt-0.5">{activeScenario.title}</h1>
          <p className="text-xs font-bold opacity-95 leading-relaxed">
            {activeScenario.situationIt}
          </p>
        </div>

        {/* Helpful Phrases Lifeline (Open by default in Easy Mode!) */}
        {aiError && (
          <div className="p-3 rounded-2xl bg-[#FF5A36]/15 border-2 border-[#FF5A36] text-xs font-bold">
            <span className="font-black text-[#FF5A36] block">⚠️ {aiError.titleIt}</span>
            <span>{aiError.detailIt}</span>
          </div>
        )}
        <div className="card-surface p-3.5">
          <button
            onClick={() => setShowTactics(!showTactics)}
            className="w-full flex items-center justify-between text-xs font-black text-[#00A896]"
          >
            <span>🛟 Frasi Pronte d’Aiuto (Ascolta o invia con 1 tocco)</span>
            {showTactics ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showTactics && (
            <div className="mt-2.5 space-y-2">
              {activeScenario.tacticalPhrases.map((tp, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="text-xs min-w-0">
                    <p className="font-black">{tp.hr}</p>
                    <p className="text-slate-500 font-bold">🇮🇹 {tp.it}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => speakText(tp.hr, { lang: 'hr-HR', rate: 0.8 })}
                      className="p-2 rounded-xl bg-white dark:bg-slate-700 text-[#00C4B4]"
                      title="Ascolta lento"
                    >
                      <Turtle className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => sendTurn(tp.hr)}
                      disabled={sending || resolved}
                      className="px-2.5 py-1.5 rounded-xl bg-[#58CC02] text-white text-[11px] font-black"
                    >
                      Dillo
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dialogue Stream */}
        <div className="space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`p-3.5 rounded-3xl space-y-1.5 ${
                m.role === 'user'
                  ? 'bg-[#1CB0F6] text-white ml-6 border-b-4 border-[#1180B5]'
                  : 'card-surface mr-4'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase opacity-75">
                  {m.role === 'user' ? 'Tu' : 'Local Croato'}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => speakText(m.hr, { lang: 'hr-HR', rate: 0.75 })}
                    className="p-1 rounded-lg hover:bg-black/10"
                    title="Ascolta lento"
                  >
                    <Turtle className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => speakText(m.hr, { lang: 'hr-HR', rate: 1.0 })}
                    className="p-1 rounded-lg hover:bg-black/10"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {m.role === 'model' ? (
                <InteractiveSentence
                  hrText={m.hr}
                  itText={m.it}
                  showBcsCompare={profile?.regionalMode === 'BCS'}
                  className="text-sm"
                />
              ) : (
                <p className="text-sm font-black">{m.hr}</p>
              )}

              {m.it && <p className="text-xs opacity-85 font-bold">🇮🇹 {m.it}</p>}

              {m.localUpgradeHr && (
                <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-xs space-y-1">
                  <p className="font-black text-[#00A896]">
                    💡 Consiglio Local: "{m.localUpgradeHr}"
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>

        {resolved ? (
          <div className="p-5 rounded-3xl bg-[#D7FFB8] dark:bg-[#58CC02]/20 border-2 border-[#58CC02] text-center space-y-3">
            <DubroMascot mood="excited" size={96} />
            <h3 className="text-lg font-black flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-5 h-5 text-[#58CC02]" /> Missione Superata!
            </h3>
            <button onClick={() => setActiveScenario(null)} className="w-full btn-green">
              Scegli un altro Scenario
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              onClick={handleMicPress}
              disabled={sending}
              className={`w-full py-4 ${
                listening ? 'btn-gold animate-pulse' : isEasy ? 'btn-green' : 'btn-flame'
              }`}
            >
              <Mic className="w-6 h-6" />
              <span>
                {sending
                  ? 'Risposta in arrivo...'
                  : listening
                  ? 'Parla ora in Croato...'
                  : 'Parla al Microfono'}
              </span>
            </button>

            {/* Optional Written Reply Box so beginners can also practice writing their response! */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (typedFallback.trim()) sendTurn(typedFallback);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={typedFallback}
                onChange={(e) => setTypedFallback(e.target.value)}
                placeholder="Oppure scrivi qui la tua risposta in croato..."
                className="duo-input py-2.5 text-xs flex-1"
              />
              <button
                type="submit"
                disabled={!typedFallback.trim() || sending}
                className="btn-sky px-4 text-xs disabled:opacity-40"
              >
                Invia
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Playful Header */}
      <div
        className={`p-4 rounded-3xl text-white flex items-center gap-3 border-b-[5px] transition-colors ${
          difficultyTab === 'easy'
            ? 'bg-[#58CC02] border-[#3B8C00]'
            : 'bg-[#FF5A36] border-[#C93B1B]'
        }`}
      >
        <DubroMascot mood={difficultyTab === 'easy' ? 'happy' : 'shocked'} size={80} />
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-black uppercase bg-black/20 px-2.5 py-0.5 rounded-full">
            {difficultyTab === 'easy' ? 'Zero Stress · Principianti' : 'Alta Pressione · B1/B2'}
          </span>
          <h1 className="text-xl font-black mt-1">Vita Reale & Survival</h1>
          <p className="text-xs font-bold opacity-95">
            {difficultyTab === 'easy'
              ? 'Scenari facili, lenti e gentili con frasi pronte per chi parte da zero!'
              : 'Emergenze vere, multe e imprevisti: tiratene fuori parlando croato!'}
          </p>
        </div>
      </div>

      {/* EASY vs HARDCORE Mode Switcher */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            playPopSound();
            setDifficultyTab('easy');
          }}
          className={`py-3 px-3 rounded-2xl font-black text-xs border-2 border-b-4 flex items-center justify-center gap-1.5 transition-all ${
            difficultyTab === 'easy'
              ? 'bg-[#58CC02] text-white border-[#3B8C00]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          <Smile className="w-4 h-4 shrink-0" /> Modalità Facile
        </button>

        <button
          onClick={() => {
            playPopSound();
            setDifficultyTab('hardcore');
          }}
          className={`py-3 px-3 rounded-2xl font-black text-xs border-2 border-b-4 flex items-center justify-center gap-1.5 transition-all ${
            difficultyTab === 'hardcore'
              ? 'bg-[#FF5A36] text-white border-[#C93B1B]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          <Flame className="w-4 h-4 shrink-0" /> Hardcore
        </button>
      </div>

      {/* Scenarios List */}
      <div className="space-y-3">
        {visibleScenarios.map((sc) => (
          <div key={sc.id} className="card-surface p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span
                  className={`text-[10px] font-black uppercase block ${
                    sc.mode === 'easy' ? 'text-[#58CC02]' : 'text-[#FF5A36]'
                  }`}
                >
                  {sc.location} · {sc.difficulty}
                </span>
                <h2 className="text-base font-black">{sc.title}</h2>
              </div>
              {sc.completedCount > 0 && (
                <span className="stat-pill text-[#58CC02]">✓ {sc.completedCount}x</span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-bold leading-relaxed">
              {sc.situationIt}
            </p>
            <button
              onClick={() => startScenario(sc)}
              className={`w-full text-sm ${sc.mode === 'easy' ? 'btn-green' : 'btn-flame'}`}
            >
              {sc.mode === 'easy' ? '🌱 Avvia Scenario Facile Guidato' : '🔥 Affronta Emergenza'}
            </button>
          </div>
        ))}
      </div>

      {/* Custom Scenario Builder (Adapts to Easy or Hardcore!) */}
      <div className="card-surface p-4 border-2 border-[#FFC800] space-y-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#F59E0B] shrink-0" />
          <h3 className="font-black text-sm">
            Crea il Tuo Scenario ({difficultyTab === 'easy' ? 'Facile' : 'Hardcore'})
          </h3>
        </div>
        <textarea
          rows={2}
          value={customInputIt}
          onChange={(e) => setCustomInputIt(e.target.value)}
          placeholder={
            difficultyTab === 'easy'
              ? 'Es: Voglio ordinare una pizza margherita e una birra a Rovigno...'
              : 'Es: Il carro attrezzi a Spalato mi sta rimuovendo l’auto...'
          }
          className="duo-input text-xs"
        />
        <button
          onClick={launchCustomScenario}
          disabled={!customInputIt.trim()}
          className="w-full btn-gold disabled:opacity-40 text-xs"
        >
          <Sparkles className="w-4 h-4" /> Avvia Scenario Personalizzato
        </button>
      </div>
    </div>
  );
}
