'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  X,
  Volume2,
  Mic,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Turtle,
  Award,
  Heart,
  HelpCircle,
} from 'lucide-react';
import { db, recordActivity } from '@/lib/db';
import { recordSkillOutcome } from '@/lib/adaptiveEngine';
import { CROATIAN_SPECIAL_CHARS } from '@/lib/foundationsData';
import { callCachedAI } from '@/lib/aiClient';
import { speakText, startSpeechRecognition, analyzeShadowing } from '@/lib/speech';
import {
  playCorrectSound,
  playErrorSound,
  playPopSound,
  playStreakFanfare,
} from '@/lib/soundEffects';
import { InteractiveSentence } from '@/components/WordInspector';
import DubroMascot from '@/components/DubroMascot';

function cleanWrite(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[.,!?"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function looseWrite(s) {
  return cleanWrite(s)
    .replace(/[čć]/g, 'c')
    .replace(/đ/g, 'd')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z');
}

export default function LessonArenaPage() {
  const params = useParams();
  const router = useRouter();
  const unitId = params?.unitId;

  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const unit = useLiveQuery(() => (db && unitId ? db.units.get(unitId) : null), [unitId]);
  const allUnits = useLiveQuery(() => (db ? db.units.orderBy('order').toArray() : []), []) || [];

  const [step, setStep] = useState(0);
  const [hearts, setHearts] = useState(5);
  const [bonusLine, setBonusLine] = useState(null);
  const [loadingBonus, setLoadingBonus] = useState(false);

  // Exercise states
  const [listening, setListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [shadowResult, setShadowResult] = useState(null);
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [pickedTiles, setPickedTiles] = useState([]);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [accentNote, setAccentNote] = useState(false);
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const exercises = unit?.exercises || [];
  const totalSteps = 1 + exercises.length;
  const currentExercise = step > 0 && step <= exercises.length ? exercises[step - 1] : null;

  const shuffledPool = useMemo(() => {
    if (!currentExercise || currentExercise.type !== 'tile_order') return [];
    const combined = [...currentExercise.tiles, ...(currentExercise.distractors || [])];
    return combined
      .map((word, idx) => ({ id: `${word}-${idx}`, word }))
      .sort((a, b) => a.word.localeCompare(b.word));
  }, [currentExercise]);

  useEffect(() => {
    setListening(false);
    setSpokenTranscript('');
    setShadowResult(null);
    setSelectedChoice(null);
    setPickedTiles([]);
    setTypedAnswer('');
    setShowHint(false);
    setAccentNote(false);
    setChecked(false);
    setIsCorrect(false);

    if (currentExercise?.type === 'listening_choice') {
      speakText(currentExercise.audioHr, {
        lang: 'hr-HR',
        rate: unit?.phase === 0 ? 0.85 : profile?.speechRate || 1.0,
      });
    } else if (currentExercise?.type === 'shadowing') {
      speakText(currentExercise.hr, {
        lang: 'hr-HR',
        rate: unit?.phase === 0 ? 0.85 : profile?.speechRate || 1.0,
      });
    }
  }, [step, currentExercise?.type]);

  if (!unit) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
        <DubroMascot mood="thinking" size={96} />
        <p className="font-black text-sm">Caricamento lezione...</p>
      </div>
    );
  }

  const generateAdaptiveLine = async () => {
    setLoadingBonus(true);
    playPopSound();
    const data = await callCachedAI('/api/ai/lesson', { unitTitle: unit.title }, { useCache: true });
    setBonusLine(data);
    setLoadingBonus(false);
    if (data?.hr) {
      speakText(data.hr, { lang: 'hr-HR', rate: 0.95 });
    }
  };

  const handleShadowMic = () => {
    if (!currentExercise || listening) return;
    setListening(true);
    setSpokenTranscript('');
    setShadowResult(null);

    startSpeechRecognition({
      lang: 'hr-HR',
      interimResults: true,
      onResult: ({ transcript, isFinal }) => {
        setSpokenTranscript(transcript);
        if (isFinal) {
          const analysis = analyzeShadowing(currentExercise.hr, transcript);
          setShadowResult(analysis);
          const passed = analysis.accuracy >= 58;
          setChecked(true);
          setIsCorrect(passed);
          if (passed) playCorrectSound();
          else {
            playErrorSound();
            setHearts((h) => Math.max(1, h - 1));
          }

          recordSkillOutcome({
            skillId: currentExercise.skillId || unit.skillFocus,
            isCorrect: passed,
            tag: analysis.hasDiacriticWarning ? '#c_cc_confusion' : null,
            missedPhrase: passed ? null : currentExercise.hr,
          });
        }
      },
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    });
  };

  const handleManualShadowPass = () => {
    const simulated = analyzeShadowing(currentExercise.hr, currentExercise.hr);
    setSpokenTranscript(currentExercise.hr);
    setShadowResult(simulated);
    setChecked(true);
    setIsCorrect(true);
    playCorrectSound();
  };

  const verifyCurrentExercise = () => {
    if (!currentExercise) return;

    if (currentExercise.type === 'listening_choice') {
      if (selectedChoice === null) return;
      const ok = selectedChoice === currentExercise.correctIndex;
      setChecked(true);
      setIsCorrect(ok);
      if (ok) playCorrectSound();
      else {
        playErrorSound();
        setHearts((h) => Math.max(1, h - 1));
      }
      recordSkillOutcome({
        skillId: currentExercise.skillId || unit.skillFocus,
        isCorrect: ok,
        missedPhrase: ok ? null : currentExercise.audioHr,
      });
    } else if (currentExercise.type === 'tile_order') {
      const userBuilt = pickedTiles.map((t) => t.word).join(' ');
      const ok = cleanWrite(userBuilt) === cleanWrite(currentExercise.answer);
      setChecked(true);
      setIsCorrect(ok);
      if (ok) {
        playCorrectSound();
        speakText(currentExercise.answer, { lang: 'hr-HR', rate: 0.95 });
      } else {
        playErrorSound();
        setHearts((h) => Math.max(1, h - 1));
      }
      recordSkillOutcome({
        skillId: currentExercise.skillId || unit.skillFocus,
        isCorrect: ok,
        missedPhrase: ok ? null : currentExercise.answer,
      });
    } else if (currentExercise.type === 'writing_pattern') {
      const exact = cleanWrite(typedAnswer) === cleanWrite(currentExercise.answer);
      const loose = looseWrite(typedAnswer) === looseWrite(currentExercise.answer);
      const ok = exact || loose;
      setAccentNote(!exact && loose);
      setChecked(true);
      setIsCorrect(ok);
      if (ok) {
        playCorrectSound();
        speakText(currentExercise.answer, { lang: 'hr-HR', rate: 0.95 });
      } else {
        playErrorSound();
        setHearts((h) => Math.max(1, h - 1));
      }
      recordSkillOutcome({
        skillId: currentExercise.skillId || unit.skillFocus,
        isCorrect: ok,
        missedPhrase: ok ? null : currentExercise.answer,
      });
    }
  };

  const advanceStep = async () => {
    playPopSound();
    if (step < exercises.length) {
      setStep(step + 1);
    } else {
      if (db) {
        await db.units.update(unit.id, { completed: true, unlocked: true });
        const nextUnit = allUnits.find((u) => u.order === unit.order + 1);
        if (nextUnit) {
          await db.units.update(nextUnit.id, { unlocked: true });
        }
        await recordActivity({ xp: 60, gems: 15, readingMins: 6, drillMins: 4 });
      }
      playStreakFanfare();
      setStep(exercises.length + 1);
    }
  };

  // Victory Screen (Duolingo-style Celebration!)
  if (step > exercises.length) {
    return (
      <div className="min-h-[82vh] flex flex-col items-center justify-center text-center space-y-5 py-8">
        <DubroMascot mood="excited" size={132} />
        <div>
          <span className="px-3.5 py-1 rounded-full bg-[#FFC800]/25 text-[#B45309] dark:text-[#FFC800] font-black text-xs uppercase">
            Unità {unit.order} Completata!
          </span>
          <h1 className="text-2xl font-black mt-2">Svaka čast, majstore!</h1>
          <p className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1">
            Hai sbloccato il passo successivo del percorso verso il Croato parlato e scritto!
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 w-full max-w-sm">
          <div className="card-surface p-3 border-[#FFC800]">
            <span className="text-[10px] font-black uppercase text-slate-400 block">XP</span>
            <span className="text-lg font-black text-[#F59E0B]">+60</span>
          </div>
          <div className="card-surface p-3 border-[#1CB0F6]">
            <span className="text-[10px] font-black uppercase text-slate-400 block">Gemme</span>
            <span className="text-lg font-black text-[#1CB0F6]">+15 💎</span>
          </div>
          <div className="card-surface p-3 border-[#58CC02]">
            <span className="text-[10px] font-black uppercase text-slate-400 block">Cuori</span>
            <span className="text-lg font-black text-[#FF4B4B]">{hearts}/5 ❤️</span>
          </div>
        </div>

        <button onClick={() => router.push('/')} className="w-full max-w-sm btn-green">
          <Award className="w-5 h-5" /> Continua sul Percorso
        </button>
      </div>
    );
  }

  const progressPct = Math.round(((step + 0.25) / totalSteps) * 100);

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Playful Duolingo-Style Top Progress Bar + Hearts Capsule */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          onClick={() => router.push('/')}
          className="w-9 h-9 rounded-full bg-slate-200/80 dark:bg-slate-800 flex items-center justify-center shrink-0"
          aria-label="Chiudi lezione"
        >
          <X className="w-5 h-5 text-slate-500" />
        </button>

        <div className="flex-1 h-4 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden p-0.5">
          <motion.div
            className="h-full bg-[#58CC02] rounded-full relative"
            animate={{ width: `${Math.min(100, Math.max(12, progressPct))}%` }}
          >
            <div className="h-1 bg-white/35 rounded-full mx-2 mt-0.5" />
          </motion.div>
        </div>

        <div className="stat-pill text-[#FF4B4B]">
          <Heart className="w-4 h-4 fill-current" />
          <span>{hearts}</span>
        </div>
      </div>

      {/* STEP 0: Theory Bite + Dialogues with Tap-Any-Word */}
      {step === 0 && (
        <div className="space-y-4">
          <div className="card-surface p-4 border-l-4 border-l-[#00C4B4]">
            <span className="text-[11px] font-black uppercase text-[#00A896]">
              Unità {unit.order} · {unit.cefr} · Tocca qualsiasi parola per tradurla!
            </span>
            <h1 className="text-xl font-black mt-0.5">{unit.title}</h1>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
              {unit.subtitle}
            </p>
          </div>

          {/* Mascot Speech Bubble Tip */}
          <div className="p-4 rounded-3xl bg-[#FFC800]/15 border-2 border-[#FFC800]/50 flex gap-3 items-center">
            <DubroMascot mood="happy" size={68} />
            <div className="text-xs leading-relaxed min-w-0 flex-1">
              <span className="font-black uppercase text-[#B45309] dark:text-[#FFC800] block mb-0.5">
                Spiegazione Semplice da Zero
              </span>
              <p className="font-bold text-slate-800 dark:text-slate-100">{unit.tipIt}</p>
            </div>
          </div>

          {/* Dialogues */}
          <div className="space-y-3">
            {unit.dialogues.map((line, idx) => (
              <div key={idx} className="card-surface p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#00A896] uppercase truncate">
                    {line.speaker}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => speakText(line.hr, { lang: 'hr-HR', rate: 0.72 })}
                      className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold flex items-center gap-1"
                    >
                      <Turtle className="w-3.5 h-3.5 text-[#00C4B4]" /> 0.7x
                    </button>
                    <button
                      onClick={() => speakText(line.hr, { lang: 'hr-HR', rate: 1.0 })}
                      className="px-2.5 py-1 rounded-xl bg-[#00C4B4] text-white text-xs font-extrabold flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> 1.0x
                    </button>
                  </div>
                </div>

                <InteractiveSentence
                  hrText={line.hr}
                  itText={line.it}
                  srbText={line.srb}
                  showBcsCompare={profile?.regionalMode === 'BCS'}
                  className="text-base"
                />

                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  🇮🇹 {line.it}
                </p>
              </div>
            ))}

            {bonusLine && (
              <div className="card-surface p-4 border-2 border-[#CE82FF] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#8638BD] dark:text-[#CE82FF]">
                    ⚡ {bonusLine.speaker}
                  </span>
                  <button
                    onClick={() => speakText(bonusLine.hr, { lang: 'hr-HR', rate: 0.95 })}
                    className="p-1.5 rounded-xl bg-[#CE82FF] text-white"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <InteractiveSentence
                  hrText={bonusLine.hr}
                  itText={bonusLine.it}
                  srbText={bonusLine.srb}
                  showBcsCompare={true}
                />
                <p className="text-xs text-slate-500 font-bold">{bonusLine.it}</p>
              </div>
            )}
          </div>

          <button
            onClick={generateAdaptiveLine}
            disabled={loadingBonus}
            className="w-full btn-neutral text-xs"
          >
            <Sparkles className="w-4 h-4 text-[#CE82FF]" />
            {loadingBonus ? 'Generazione frase extra...' : 'Frase Extra AI su questo argomento'}
          </button>

          <button onClick={() => setStep(1)} className="w-full btn-green text-base">
            Inizia gli Esercizi Guidati →
          </button>
        </div>
      )}

      {/* STEP 1..N: Speaking, Listening, Tile-Building & Pattern-Writing Exercises */}
      {currentExercise && (
        <div className="space-y-4">
          <div className="card-surface p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-[#00C4B4]/15 text-[#00A896]">
                {currentExercise.type === 'shadowing'
                  ? '🎙️ Pronuncia & Shadowing'
                  : currentExercise.type === 'listening_choice'
                  ? '👂 Ascolto & Comprensione'
                  : currentExercise.type === 'writing_pattern'
                  ? '✍️ Scrittura & Pattern Recognition'
                  : '🧩 Costruisci la Frase'}
              </span>

              {currentExercise.hintIt && (
                <button
                  onClick={() => {
                    playPopSound();
                    setShowHint(!showHint);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-[#FFC800]/25 text-[#B45309] dark:text-[#FFC800] text-xs font-black flex items-center gap-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" /> Aiuto
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <DubroMascot
                mood={checked ? (isCorrect ? 'excited' : 'shocked') : 'happy'}
                size={58}
              />
              <h2 className="text-base font-black leading-snug">{currentExercise.promptIt}</h2>
            </div>

            {showHint && currentExercise.hintIt && (
              <div className="p-2.5 rounded-2xl bg-[#FFC800]/15 border border-[#FFC800] text-xs font-extrabold">
                💡 Aiuto: <strong>{currentExercise.hintIt}</strong>
              </div>
            )}

            {/* TYPE 1: SHADOWING */}
            {currentExercise.type === 'shadowing' && (
              <div className="space-y-3.5 pt-1">
                <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/90 space-y-2">
                  <InteractiveSentence
                    hrText={currentExercise.hr}
                    itText={currentExercise.it}
                    srbText={currentExercise.srb}
                    showBcsCompare={profile?.regionalMode === 'BCS'}
                    className="text-lg"
                  />
                  <p className="text-xs font-bold text-slate-500">🇮🇹 {currentExercise.it}</p>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      onClick={() => speakText(currentExercise.hr, { lang: 'hr-HR', rate: 0.72 })}
                      className="btn-neutral text-xs min-h-[42px]"
                    >
                      <Turtle className="w-4 h-4 text-[#00C4B4]" /> Lento 0.7x
                    </button>
                    <button
                      onClick={() => speakText(currentExercise.hr, { lang: 'hr-HR', rate: 1.0 })}
                      className="btn-sky text-xs min-h-[42px]"
                    >
                      <Volume2 className="w-4 h-4" /> Normale 1.0x
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleShadowMic}
                  className={`w-full py-4 ${
                    listening ? 'btn-flame animate-pulse' : 'btn-adriatic'
                  }`}
                >
                  <Mic className="w-6 h-6" />
                  <span>
                    {listening
                      ? 'Ti ascolto... Parla ora!'
                      : shadowResult
                      ? 'Riprova al Microfono'
                      : 'Tocca e Ripeti a Voce Alta'}
                  </span>
                </button>

                {!shadowResult && !listening && (
                  <button
                    onClick={handleManualShadowPass}
                    className="w-full text-center text-xs font-bold text-slate-400 underline"
                  >
                    Non puoi parlare ora? Continua in modalità silenziosa
                  </button>
                )}

                {shadowResult && (
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black">Precisione: {shadowResult.accuracy}%</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {shadowResult.words.map((item, idx) => (
                        <span
                          key={idx}
                          className={`px-2.5 py-1 rounded-xl border text-xs font-black ${
                            item.status === 'exact'
                              ? 'bg-[#58CC02]/15 border-[#58CC02] text-[#3B8C00] dark:text-[#58CC02]'
                              : item.status === 'close'
                              ? 'bg-[#FFC800]/20 border-[#FFC800] text-[#B45309] dark:text-[#FFC800]'
                              : 'bg-[#FF5A36]/15 border-[#FF5A36] text-[#FF5A36]'
                          }`}
                        >
                          {item.word}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TYPE 2: LISTENING CHOICE */}
            {currentExercise.type === 'listening_choice' && (
              <div className="space-y-3 pt-1">
                <div className="flex gap-2">
                  <button
                    onClick={() => speakText(currentExercise.audioHr, { lang: 'hr-HR', rate: 0.72 })}
                    className="btn-neutral px-3.5"
                  >
                    <Turtle className="w-5 h-5 text-[#00C4B4]" />
                  </button>
                  <button
                    onClick={() => speakText(currentExercise.audioHr, { lang: 'hr-HR', rate: 0.95 })}
                    className="btn-sky flex-1 text-sm"
                  >
                    <Volume2 className="w-5 h-5" /> Ascolta Audio
                  </button>
                </div>

                <div className="space-y-2">
                  {currentExercise.options.map((opt, idx) => {
                    const active = selectedChoice === idx;
                    const showRight = checked && idx === currentExercise.correctIndex;
                    const showWrong = checked && active && idx !== currentExercise.correctIndex;

                    return (
                      <button
                        key={idx}
                        disabled={checked}
                        onClick={() => {
                          playPopSound();
                          setSelectedChoice(idx);
                        }}
                        className={`w-full text-left p-3.5 rounded-2xl border-2 border-b-4 font-extrabold text-sm transition-all ${
                          showRight
                            ? 'bg-[#58CC02]/20 border-[#58CC02]'
                            : showWrong
                            ? 'bg-[#FF5A36]/20 border-[#FF5A36]'
                            : active
                            ? 'bg-[#1CB0F6]/15 border-[#1CB0F6]'
                            : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TYPE 3: TILE ORDER */}
            {currentExercise.type === 'tile_order' && (
              <div className="space-y-4 pt-1">
                <div className="min-h-[68px] p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-wrap gap-2 items-center">
                  {pickedTiles.length === 0 && (
                    <span className="text-xs font-bold text-slate-400">
                      Tocca le parole qui sotto per formare la frase...
                    </span>
                  )}
                  {pickedTiles.map((tile) => (
                    <button
                      key={tile.id}
                      disabled={checked}
                      onClick={() => {
                        playPopSound();
                        setPickedTiles(pickedTiles.filter((t) => t.id !== tile.id));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#1CB0F6] text-white font-black text-sm border-b-4 border-[#1180B5]"
                    >
                      {tile.word}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  {shuffledPool.map((tile) => {
                    const used = pickedTiles.some((t) => t.id === tile.id);
                    return (
                      <button
                        key={tile.id}
                        disabled={used || checked}
                        onClick={() => {
                          playPopSound();
                          speakText(tile.word, { lang: 'hr-HR', rate: 0.95 });
                          setPickedTiles([...pickedTiles, tile]);
                        }}
                        className={`px-3.5 py-2 rounded-xl font-black text-sm border-2 border-b-4 transition-all ${
                          used
                            ? 'opacity-25 bg-slate-200 dark:bg-slate-800 border-slate-300'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 active:translate-y-[2px]'
                        }`}
                      >
                        {tile.word}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TYPE 4: WRITING & PATTERN RECOGNITION */}
            {currentExercise.type === 'writing_pattern' && (
              <div className="space-y-3 pt-1">
                <input
                  type="text"
                  value={typedAnswer}
                  disabled={checked}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && typedAnswer.trim() && !checked) {
                      verifyCurrentExercise();
                    }
                  }}
                  placeholder="Scrivi qui la frase croata..."
                  className="duo-input"
                />

                {/* 1-Tap Croatian Diacritics Bar */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-black text-slate-400 mr-1">Accenti HR:</span>
                  {CROATIAN_SPECIAL_CHARS.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      disabled={checked}
                      onClick={() => {
                        playPopSound();
                        setTypedAnswer((prev) => prev + ch);
                      }}
                      className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 border-b-4 font-black text-sm active:translate-y-[2px]"
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Feedback & Continue Banner */}
          {checked ? (
            <div
              className={`p-4 rounded-3xl border-2 border-b-4 space-y-3 ${
                isCorrect
                  ? 'bg-[#D7FFB8] dark:bg-[#58CC02]/20 border-[#58CC02]'
                  : 'bg-[#FFDFE0] dark:bg-[#FF5A36]/20 border-[#FF5A36]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-black text-sm flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5" />
                  {isCorrect
                    ? accentNote
                      ? 'Esatto! (Fai caso agli accenti qui sotto)'
                      : 'Odlično! Risposta perfetta!'
                    : 'Nessun problema! Guarda la soluzione:'}
                </span>
                {!isCorrect && (
                  <button
                    onClick={() => {
                      setChecked(false);
                      setShadowResult(null);
                      setPickedTiles([]);
                    }}
                    className="text-xs font-black underline flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Riprova
                  </button>
                )}
              </div>

              {(currentExercise.type === 'tile_order' ||
                currentExercise.type === 'writing_pattern') && (
                <p className="text-xs font-black">
                  Forma corretta: "{currentExercise.answer}"
                </p>
              )}

              {currentExercise.explanationIt && (
                <p className="text-xs font-bold">{currentExercise.explanationIt}</p>
              )}

              <button
                onClick={advanceStep}
                className={`w-full ${isCorrect ? 'btn-green' : 'btn-flame'}`}
              >
                Continua →
              </button>
            </div>
          ) : (
            currentExercise.type !== 'shadowing' && (
              <button
                onClick={verifyCurrentExercise}
                disabled={
                  (currentExercise.type === 'listening_choice' && selectedChoice === null) ||
                  (currentExercise.type === 'tile_order' && pickedTiles.length === 0) ||
                  (currentExercise.type === 'writing_pattern' && !typedAnswer.trim())
                }
                className="w-full btn-green disabled:opacity-40"
              >
                Controlla
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
