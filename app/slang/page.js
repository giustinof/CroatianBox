'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sparkles,
  Volume2,
  BookmarkPlus,
  Check,
  Headphones,
  BookMarked,
  AlertTriangle,
  Flame,
} from 'lucide-react';
import { db, addWordToVault, recordActivity } from '@/lib/db';
import { SLANG_DECODE_QUIZ } from '@/lib/seedData';
import { EXTRA_SLANG_DECODE_QUIZ } from '@/lib/megaExpansionData';
import { speakText } from '@/lib/speech';
import { playCorrectSound, playErrorSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

const ALL_SLANG_QUIZ = [...SLANG_DECODE_QUIZ, ...EXTRA_SLANG_DECODE_QUIZ];

const CATEGORIES = [
  'Tutti',
  'Intercalari & Filler Reali',
  'Complimenti & Chiacchiere da Serata',
  'Esclamazioni & Frustrazione',
  'Insulti Comuni & Traffico',
];

export default function BalkanUnfilteredSlangPage() {
  const slangList = useLiveQuery(() => (db ? db.slang.toArray() : []), []) || [];
  const vaultCount = useLiveQuery(() => (db ? db.vault.count() : 0), []) || 0;

  const [tab, setTab] = useState('dictionary'); // 'dictionary' | 'decode_quiz'
  const [intensityFilter, setIntensityFilter] = useState(0); // 0 = All, 1, 2, 3
  const [categoryFilter, setCategoryFilter] = useState('Tutti');
  const [savedIds, setSavedIds] = useState({});

  // "Decodifica il Local" Quiz State
  const [quizIdx, setQuizIdx] = useState(0);
  const [pickedOpt, setPickedOpt] = useState(null);
  const [quizScore, setQuizScore] = useState(0);

  const filtered = useMemo(() => {
    return slangList.filter((item) => {
      if (intensityFilter !== 0 && item.intensity !== intensityFilter) return false;
      if (categoryFilter !== 'Tutti' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [slangList, intensityFilter, categoryFilter]);

  const handleSaveToVault = async (entry) => {
    const res = await addWordToVault({
      hr: entry.hr,
      srb: entry.srb,
      bih: entry.bih,
      it: entry.it,
      grammarTag: `Slang Livello ${entry.intensity}/3`,
      category: 'Slang & Strada',
      example: entry.exampleHr,
    });
    playCorrectSound();
    setSavedIds((prev) => ({ ...prev, [entry.id]: res }));
  };

  const currentQuiz = ALL_SLANG_QUIZ[quizIdx];

  const handleQuizAnswer = async (idx) => {
    if (pickedOpt !== null) return;
    setPickedOpt(idx);
    const ok = idx === currentQuiz.correctIndex;
    if (ok) {
      playCorrectSound();
      setQuizScore((s) => s + 1);
      await recordActivity({ xp: 15, readingMins: 1 });
    } else {
      playErrorSound();
    }
  };

  const nextQuizQuestion = () => {
    playPopSound();
    setPickedOpt(null);
    setQuizIdx((idx) => (idx + 1) % ALL_SLANG_QUIZ.length);
  };

  return (
    <div className="space-y-4">
      {/* Quick Switcher between Slang Unfiltered & SRS Vocabulary Vault */}
      <div className="grid grid-cols-2 gap-2">
        <div className="btn-spicy text-xs py-2.5">
          <Sparkles className="w-4 h-4" /> Slang & Psovke ({slangList.length})
        </div>
        <Link href="/vault" onClick={() => playPopSound()} className="btn-neutral text-xs py-2.5">
          <BookMarked className="w-4 h-4 text-[#00A896]" /> Tuo Vault SRS ({vaultCount})
        </Link>
      </div>

      {/* Hero Banner with Cool Sunglasses Dubro */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-[#8338EC] to-[#5E1FB8] text-white flex items-center gap-3 shadow-lg">
        <DubroMascot mood="sunglasses" size={76} />
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-full">
            Zero Censura · Psovke & Ulični Govor
          </span>
          <h1 className="text-xl font-black mt-1">Balkan Unfiltered</h1>
          <p className="text-xs opacity-95">
            Capisci il 100% dei local al bar, allo stadio e nel traffico: dal "Polako" alle vere psovke balcaniche.
          </p>
        </div>
      </div>

      {/* Sub-mode Toggle: Dictionary vs "Decodifica il Local" Quiz */}
      <div className="flex gap-2">
        <button
          onClick={() => {
            playPopSound();
            setTab('dictionary');
          }}
          className={`flex-1 py-2.5 rounded-2xl font-black text-xs border-2 transition-all ${
            tab === 'dictionary'
              ? 'bg-[#8338EC]/15 border-[#8338EC] text-[#8338EC] dark:text-purple-300'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          📖 Enciclopedia da Strada
        </button>
        <button
          onClick={() => {
            playPopSound();
            setTab('decode_quiz');
            speakText(currentQuiz.audioHr, { lang: 'hr-HR', rate: 1.08 });
          }}
          className={`flex-1 py-2.5 rounded-2xl font-black text-xs border-2 transition-all ${
            tab === 'decode_quiz'
              ? 'bg-[#FFB703]/20 border-[#FFB703] text-[#CC9200] dark:text-[#FFB703]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          🎧 Quiz "Decodifica il Local"
        </button>
      </div>

      {tab === 'dictionary' ? (
        <>
          {/* Intensity Filter Pills */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { val: 0, label: 'Tutti' },
              { val: 1, label: '1/3 Soft' },
              { val: 2, label: '2/3 Da Bar' },
              { val: 3, label: '3/3 Psovke' },
            ].map((pill) => (
              <button
                key={pill.val}
                onClick={() => {
                  playPopSound();
                  setIntensityFilter(pill.val);
                }}
                className={`py-2 rounded-xl text-[11px] font-black transition-all ${
                  intensityFilter === pill.val
                    ? pill.val === 3
                      ? 'bg-[#FF5A36] text-white'
                      : 'bg-[#8338EC] text-white'
                    : 'bg-white dark:bg-[#16213E] border border-slate-200 dark:border-slate-700'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Category Wrapped Pills (Zero Horizontal Overflow) */}
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  playPopSound();
                  setCategoryFilter(cat);
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition-all ${
                  categoryFilter === cat
                    ? 'bg-[#0B132B] text-white dark:bg-white dark:text-[#0B132B]'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Slang Cards */}
          <div className="space-y-3">
            {filtered.map((item) => {
              const badgeStyle =
                item.intensity === 3
                  ? 'bg-[#FF5A36]/15 text-[#FF5A36] border-[#FF5A36]/30'
                  : item.intensity === 2
                  ? 'bg-[#FFB703]/20 text-[#CC9200] dark:text-[#FFB703] border-[#FFB703]/40'
                  : 'bg-[#00A896]/15 text-[#00A896] border-[#00A896]/30';

              return (
                <div key={item.id} className="card-surface p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${badgeStyle}`}
                        >
                          {item.intensity === 1
                            ? '1/3 Colloquiale'
                            : item.intensity === 2
                            ? '2/3 Ruvido / Da Bar'
                            : '3/3 Hardcore / Psovke'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {item.regionTag}
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-[#0B132B] dark:text-white">
                        {item.hr}
                      </h3>
                    </div>

                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => speakText(item.hr, { lang: 'hr-HR', rate: 0.95 })}
                        className="p-2.5 rounded-2xl bg-[#8338EC] text-white border-b-4 border-[#5E1FB8] active:translate-y-[2px]"
                        title="Ascolta pronuncia"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleSaveToVault(item)}
                        className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-[#00A896]"
                        title="Salva nel Vault"
                      >
                        {savedIds[item.id] ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <BookmarkPlus className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 space-y-0.5">
                    <p className="text-sm font-black text-[#8338EC] dark:text-purple-300">
                      🇮🇹 {item.it}
                    </p>
                    <p className="text-[11px] font-bold text-slate-500">
                      Lett.: "{item.literalIt}" · SRB: {item.srb}
                    </p>
                  </div>

                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-1.5">
                    {item.intensity === 3 && (
                      <AlertTriangle className="w-4 h-4 text-[#FF5A36] shrink-0 mt-0.5" />
                    )}
                    <span>{item.usageNote}</span>
                  </p>

                  {/* Street Example with Audio */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
                    <div className="text-xs">
                      <p className="font-extrabold italic">"{item.exampleHr}"</p>
                      <p className="text-slate-500 font-bold">{item.exampleIt}</p>
                    </div>
                    <button
                      onClick={() => speakText(item.exampleHr, { lang: 'hr-HR', rate: 1.05 })}
                      className="p-2 rounded-xl bg-[#8338EC]/15 text-[#8338EC] shrink-0"
                      title="Ascolta frase veloce"
                    >
                      <Headphones className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* INTERACTIVE "DECODIFICA IL LOCAL" LISTENING QUIZ */
        <div className="card-surface p-5 space-y-4 border-2 border-[#8338EC]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-[#8338EC] flex items-center gap-1">
              <Flame className="w-4 h-4" /> Sfida {quizIdx + 1}/{SLANG_DECODE_QUIZ.length}
            </span>
            <span className="text-xs font-black text-[#FFB703]">Punteggio: {quizScore}</span>
          </div>

          <p className="text-xs font-bold text-slate-500">
            Contesto: <strong>{currentQuiz.speakerContext}</strong>
          </p>

          <button
            onClick={() => speakText(currentQuiz.audioHr, { lang: 'hr-HR', rate: 1.1 })}
            className="w-full btn-spicy py-4"
          >
            <Volume2 className="w-6 h-6" /> Ascolta Frase Veloce da Strada (1.1x)
          </button>

          {pickedOpt !== null && (
            <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold">
              Ha detto: "{currentQuiz.audioHr}"
            </div>
          )}

          <div className="space-y-2">
            <span className="text-xs font-black uppercase text-slate-400">
              Cosa intendeva DAVVERO il local?
            </span>
            {currentQuiz.options.map((opt, idx) => {
              const isRight = pickedOpt !== null && idx === currentQuiz.correctIndex;
              const isWrong = pickedOpt === idx && idx !== currentQuiz.correctIndex;
              return (
                <button
                  key={idx}
                  disabled={pickedOpt !== null}
                  onClick={() => handleQuizAnswer(idx)}
                  className={`w-full text-left p-3.5 rounded-2xl border-2 text-xs font-extrabold transition-all ${
                    isRight
                      ? 'bg-[#58CC02]/20 border-[#58CC02]'
                      : isWrong
                      ? 'bg-[#FF4B4B]/20 border-[#FF4B4B]'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {pickedOpt !== null && (
            <div className="p-3.5 rounded-2xl bg-[#8338EC]/10 border border-[#8338EC]/30 space-y-2">
              <p className="text-xs font-bold">{currentQuiz.explanationIt}</p>
              <button onClick={nextQuizQuestion} className="w-full btn-gold text-xs">
                Prossimo Local da Decodificare →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
