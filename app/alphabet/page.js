'use client';

import React, { useMemo, useState } from 'react';
import {
  Volume2,
  Mic,
  BookmarkPlus,
  Check,
  Ear,
  Turtle,
  Search,
} from 'lucide-react';
import { GAJICA_ALPHABET, BASE_150_CATEGORIES } from '@/lib/foundationsData';
import { EXTRA_VOCAB_CATEGORIES } from '@/lib/megaExpansionData';
import { speakText, startSpeechRecognition, analyzeShadowing } from '@/lib/speech';
import { addWordToVault, bulkAddToVault, recordActivity } from '@/lib/db';
import { playCorrectSound, playErrorSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

export default function AlphabetAndBase150Page() {
  const [section, setSection] = useState('alphabet'); // 'alphabet' | 'quiz' | 'base150'
  const [filterType, setFilterType] = useState('all'); // 'all' | 'special' | 'trap'
  const [activeLetter, setActiveLetter] = useState(GAJICA_ALPHABET[2]); // Start on 'C c' or user pick
  const [listeningWord, setListeningWord] = useState(null);
  const [practiceResult, setPracticeResult] = useState(null);
  const [savedMap, setSavedMap] = useState({});
  const [openCatId, setOpenCatId] = useState(BASE_150_CATEGORIES[0].id);
  const [vocabTier, setVocabTier] = useState('ALL'); // 'ALL' | 'ZERO' | 'A1' | 'A2B1' | 'B2C1'
  const [vocabSearch, setVocabSearch] = useState('');
  const [bulkStatus, setBulkStatus] = useState('');

  const allVocabCategories = useMemo(
    () => [
      ...BASE_150_CATEGORIES.map((c) => ({ ...c, levelBadge: 'Zero-A1 Base' })),
      ...EXTRA_VOCAB_CATEGORIES,
    ],
    []
  );

  const totalWordsCount = useMemo(
    () => allVocabCategories.reduce((acc, c) => acc + c.words.length, 0),
    [allVocabCategories]
  );

  const filteredVocabCategories = useMemo(() => {
    const q = vocabSearch.trim().toLowerCase();
    return allVocabCategories
      .filter((c) => {
        if (vocabTier === 'ZERO') return c.levelBadge === 'Zero-A1 Base';
        if (vocabTier === 'A1') return c.levelBadge === 'A1 Esame';
        if (vocabTier === 'A2B1') return c.levelBadge === 'A2-B1';
        if (vocabTier === 'B2C1') return c.levelBadge === 'B2-C1 Nativo';
        return true;
      })
      .map((c) => {
        if (!q) return c;
        const matched = c.words.filter(
          (w) =>
            w.hr.toLowerCase().includes(q) ||
            w.it.toLowerCase().includes(q) ||
            (w.srb || '').toLowerCase().includes(q)
        );
        return { ...c, words: matched };
      })
      .filter((c) => c.words.length > 0);
  }, [allVocabCategories, vocabTier, vocabSearch]);

  // Sound Ear Quiz state
  const quizPool = useMemo(
    () => GAJICA_ALPHABET.filter((l) => l.type !== 'easy' || l.letter.startsWith('A')),
    []
  );
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState(null);

  const visibleLetters = useMemo(() => {
    if (filterType === 'all') return GAJICA_ALPHABET;
    if (filterType === 'special') {
      return GAJICA_ALPHABET.filter((l) => l.type === 'special' || l.type === 'digraph');
    }
    return GAJICA_ALPHABET.filter((l) => l.type === 'trap');
  }, [filterType]);

  const currentQuizItem = quizPool[quizIdx % quizPool.length];
  const quizOptions = useMemo(() => {
    const target = currentQuizItem;
    const others = GAJICA_ALPHABET.filter((l) => l.letter !== target.letter)
      .slice(quizIdx % 10, (quizIdx % 10) + 3);
    return [target, ...others].sort((a, b) => a.letter.localeCompare(b.letter));
  }, [currentQuizItem, quizIdx]);

  const handleSelectLetter = (item) => {
    playPopSound();
    setActiveLetter(item);
    setPracticeResult(null);
    // Speak first example word slowly so user hears the exact phoneme inside a real word
    speakText(item.examples[0].hr, { lang: 'hr-HR', rate: 0.85 });
  };

  const practiceWordWithMic = (wordHr) => {
    if (listeningWord) return;
    setListeningWord(wordHr);
    setPracticeResult(null);

    startSpeechRecognition({
      lang: 'hr-HR',
      interimResults: false,
      onResult: ({ transcript, isFinal }) => {
        if (isFinal) {
          const res = analyzeShadowing(wordHr, transcript);
          const ok = res.accuracy >= 65;
          setPracticeResult({ wordHr, transcript, accuracy: res.accuracy, ok });
          if (ok) {
            playCorrectSound();
            recordActivity({ xp: 8, readingMins: 0.5 });
          } else {
            playErrorSound();
          }
        }
      },
      onEnd: () => setListeningWord(null),
      onError: () => setListeningWord(null),
    });
  };

  const handleSaveWord = async (w, tag = 'Base 150') => {
    const res = await addWordToVault({
      hr: w.hr,
      srb: w.srb || w.hr,
      it: w.it,
      grammarTag: tag,
      category: 'Base 150',
    });
    playCorrectSound();
    setSavedMap((prev) => ({ ...prev, [w.hr]: res }));
  };

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Playful Header */}
      <div className="card-surface p-4 bg-gradient-to-r from-[#00C4B4]/15 to-[#1CB0F6]/15 flex items-center gap-3">
        <DubroMascot mood="happy" size={76} />
        <div className="min-w-0 flex-1">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#00C4B4] text-white text-[10px] font-black uppercase">
            Partenza da Zero Assoluto
          </span>
          <h1 className="text-lg font-black leading-tight mt-1">
            30 Suoni Gajica & {totalWordsCount}+ Parole A0→C1
          </h1>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-300 mt-0.5">
            Ascolta ogni lettera dentro parole vere e padroneggia tutti i 30 blocchi lessicali dall’Esame A1 fino al C1 Nativo!
          </p>
        </div>
      </div>

      {/* 3-Tab Switcher (Fits 100% cleanly without horizontal overflow) */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          onClick={() => {
            playPopSound();
            setSection('alphabet');
          }}
          className={`py-2.5 px-2 rounded-2xl text-xs font-black border-2 border-b-4 transition-all text-center ${
            section === 'alphabet'
              ? 'bg-[#00C4B4] text-white border-[#028090]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          🔤 30 Lettere
        </button>

        <button
          onClick={() => {
            playPopSound();
            setSection('quiz');
            setQuizPicked(null);
            speakText(currentQuizItem.examples[0].hr, { lang: 'hr-HR', rate: 0.85 });
          }}
          className={`py-2.5 px-2 rounded-2xl text-xs font-black border-2 border-b-4 transition-all text-center ${
            section === 'quiz'
              ? 'bg-[#FFC800] text-[#1E293B] border-[#CC9200]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          👂 Quiz Suoni
        </button>

        <button
          onClick={() => {
            playPopSound();
            setSection('base150');
          }}
          className={`py-2.5 px-2 rounded-2xl text-xs font-black border-2 border-b-4 transition-all text-center ${
            section === 'base150'
              ? 'bg-[#58CC02] text-white border-[#3B8C00]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          ⭐ {totalWordsCount}+ Parole
        </button>
      </div>

      {/* ================= TAB 1: 30-LETTER INTERACTIVE SOUND LAB ================= */}
      {section === 'alphabet' && (
        <div className="space-y-4">
          {/* Filter Pills */}
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'all', label: 'Tutte (30)' },
              { id: 'special', label: 'Č Ć Đ Š Ž Lj Nj' },
              { id: 'trap', label: 'Falsi Amici (C Z G H J)' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  playPopSound();
                  setFilterType(f.id);
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-black border-2 transition-all truncate ${
                  filterType === f.id
                    ? 'bg-[#1CB0F6] text-white border-[#1180B5]'
                    : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Active Letter Inspector Spotlight */}
          {activeLetter && (
            <div className="card-surface p-4 border-2 border-[#00C4B4] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() =>
                      speakText(activeLetter.examples[0].hr, { lang: 'hr-HR', rate: 0.8 })
                    }
                    className="w-16 h-16 rounded-2xl bg-[#00C4B4] text-white border-b-4 border-[#028090] flex flex-col items-center justify-center shrink-0 active:translate-y-[2px]"
                  >
                    <span className="text-2xl font-black leading-none">{activeLetter.letter}</span>
                    <span className="text-[10px] font-bold opacity-90 mt-0.5">{activeLetter.ipa}</span>
                  </button>
                  <div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        activeLetter.type === 'special' || activeLetter.type === 'digraph'
                          ? 'bg-[#CE82FF]/20 text-[#8638BD] dark:text-[#CE82FF]'
                          : activeLetter.type === 'trap'
                          ? 'bg-[#FF5A36]/20 text-[#FF5A36]'
                          : 'bg-[#58CC02]/20 text-[#3B8C00] dark:text-[#58CC02]'
                      }`}
                    >
                      {activeLetter.type === 'special'
                        ? 'Suono Slavo con Cappellino'
                        : activeLetter.type === 'digraph'
                        ? 'Digramma (Vale 1 sola lettera!)'
                        : activeLetter.type === 'trap'
                        ? 'Attenzione Falso Amico Italiano!'
                        : 'Lettera Amica Immediata'}
                    </span>
                    <p className="text-xs font-extrabold mt-1 leading-snug">
                      {activeLetter.soundIt}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-2xl bg-[#FFC800]/15 text-xs font-bold text-slate-700 dark:text-slate-200">
                👄 <strong>Trucco Bocca:</strong> {activeLetter.mouthTip}
              </div>

              {/* 3 Real Words with Slow/Normal Audio + Mic Practice */}
              <div className="space-y-2">
                <span className="text-[11px] font-black uppercase text-slate-400 block">
                  Ascolta questo suono dentro 3 parole vere & provalo a voce:
                </span>
                {activeLetter.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-black text-sm block truncate">{ex.hr}</span>
                      <span className="text-xs font-bold text-slate-500 block truncate">
                        🇮🇹 {ex.it}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => speakText(ex.hr, { lang: 'hr-HR', rate: 0.72 })}
                        className="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-[11px] font-black flex items-center gap-1"
                        title="Ascolta lento"
                      >
                        <Turtle className="w-3.5 h-3.5 text-[#00C4B4]" /> 0.7x
                      </button>
                      <button
                        onClick={() => speakText(ex.hr, { lang: 'hr-HR', rate: 1.0 })}
                        className="p-2 rounded-xl bg-[#00C4B4] text-white border-b-2 border-[#028090]"
                        title="Ascolta normale"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => practiceWordWithMic(ex.hr)}
                        className={`p-2 rounded-xl border-b-2 ${
                          listeningWord === ex.hr
                            ? 'bg-[#FF5A36] text-white border-[#C93B1B] animate-pulse'
                            : 'bg-[#FFC800] text-[#1E293B] border-[#CC9200]'
                        }`}
                        title="Prova a pronunciarla al microfono"
                      >
                        <Mic className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {practiceResult && (
                <div
                  className={`p-3 rounded-2xl border-2 text-xs font-black flex items-center justify-between ${
                    practiceResult.ok
                      ? 'bg-[#58CC02]/15 border-[#58CC02] text-[#3B8C00] dark:text-[#58CC02]'
                      : 'bg-[#FFC800]/20 border-[#FFC800]'
                  }`}
                >
                  <span>
                    {practiceResult.ok
                      ? `🎯 Grande! "${practiceResult.wordHr}" pronunciata al ${practiceResult.accuracy}%!`
                      : `Hai detto "${practiceResult.transcript || '...'}" — riascolta a 0.7x e riprova!`}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Responsive 5-Column Tactile Tile Grid of All 30 Letters */}
          <div className="grid grid-cols-5 gap-2">
            {visibleLetters.map((item) => {
              const isSelected = activeLetter?.letter === item.letter;
              const tileColor = isSelected
                ? 'bg-[#00C4B4] text-white border-[#028090] scale-[1.04]'
                : item.type === 'special' || item.type === 'digraph'
                ? 'bg-[#CE82FF]/15 text-[#7E22CE] dark:text-[#E9D5FF] border-[#CE82FF]/50'
                : item.type === 'trap'
                ? 'bg-[#FFC800]/20 text-[#92400E] dark:text-[#FDE68A] border-[#FFC800]/60'
                : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700';

              return (
                <button
                  key={item.letter}
                  onClick={() => handleSelectLetter(item)}
                  className={`py-3 px-1 rounded-2xl border-2 border-b-4 font-black text-center transition-all active:translate-y-[2px] ${tileColor}`}
                >
                  <span className="text-sm block leading-tight">{item.letter}</span>
                  <span className="text-[10px] opacity-75 block">{item.ipa}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 2: EAR TRAINING QUIZ ================= */}
      {section === 'quiz' && currentQuizItem && (
        <div className="card-surface p-5 space-y-4 border-2 border-[#FFC800]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-[#CC9200] dark:text-[#FFC800] flex items-center gap-1">
              <Ear className="w-4 h-4" /> Allenamento Orecchio Fonetico
            </span>
            <span className="text-xs font-bold text-slate-400">
              {quizIdx + 1}/{quizPool.length}
            </span>
          </div>

          <p className="text-sm font-black">
            Ascolta la parola misteriosa ({currentQuizItem.examples[0].it}) e tocca la lettera con cui inizia!
          </p>

          <button
            onClick={() =>
              speakText(currentQuizItem.examples[0].hr, { lang: 'hr-HR', rate: 0.85 })
            }
            className="w-full btn-gold py-4"
          >
            <Volume2 className="w-6 h-6" /> Ascolta Parola Misteriosa
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            {quizOptions.map((opt) => {
              const isRight = quizPicked && opt.letter === currentQuizItem.letter;
              const isWrong =
                quizPicked === opt.letter && opt.letter !== currentQuizItem.letter;
              return (
                <button
                  key={opt.letter}
                  disabled={Boolean(quizPicked)}
                  onClick={() => {
                    setQuizPicked(opt.letter);
                    if (opt.letter === currentQuizItem.letter) {
                      playCorrectSound();
                      recordActivity({ xp: 10, readingMins: 0.5 });
                    } else {
                      playErrorSound();
                    }
                  }}
                  className={`p-4 rounded-2xl border-2 border-b-4 font-black text-lg transition-all ${
                    isRight
                      ? 'bg-[#58CC02] text-white border-[#3B8C00]'
                      : isWrong
                      ? 'bg-[#FF5A36] text-white border-[#C93B1B]'
                      : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.letter}
                </button>
              );
            })}
          </div>

          {quizPicked && (
            <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 space-y-2">
              <p className="text-xs font-black">
                Parola: <span className="text-[#00C4B4]">{currentQuizItem.examples[0].hr}</span> (
                {currentQuizItem.examples[0].it}) — {currentQuizItem.soundIt}
              </p>
              <button
                onClick={() => {
                  playPopSound();
                  const next = quizIdx + 1;
                  setQuizIdx(next);
                  setQuizPicked(null);
                  speakText(quizPool[next % quizPool.length].examples[0].hr, {
                    lang: 'hr-HR',
                    rate: 0.85,
                  });
                }}
                className="w-full btn-green text-xs"
              >
                Prossimo Suono →
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: 30-CATEGORY VOCABULARY ENCYCLOPEDIA (A0 -> C1) ================= */}
      {section === 'base150' && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-[#58CC02]/15 border-2 border-[#58CC02]/40 text-xs font-bold space-y-2">
            <p>
              📚 <strong>Lessico Completo ({totalWordsCount}+ Parole & Collocazioni · 30 Categorie):</strong> include tutte le parole richieste per l’Esame Ufficiale A1, le coppie d’aspetto A2/B1 e il lessico nativo/dialettale B2-C1!
            </p>
            {bulkStatus && <p className="text-[#3B8C00] dark:text-[#58CC02] font-black">{bulkStatus}</p>}
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={vocabSearch}
              onChange={(e) => setVocabSearch(e.target.value)}
              placeholder="Cerca parola in italiano, croato o serbo..."
              className="duo-input pl-9 text-xs"
            />
          </div>

          {/* Tier Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: 'Tutte (30)' },
              { id: 'ZERO', label: '🌱 Top 150 Zero' },
              { id: 'A1', label: '🎓 Esame A1' },
              { id: 'A2B1', label: '⚡ A2-B1 & Aspetto' },
              { id: 'B2C1', label: '🦅 B2-C1 & Dialetti' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  playPopSound();
                  setVocabTier(t.id);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border-2 transition-all ${
                  vocabTier === t.id
                    ? 'bg-[#58CC02] text-white border-[#3B8C00]'
                    : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {filteredVocabCategories.map((cat) => {
            const isOpen = Boolean(vocabSearch.trim()) || openCatId === cat.id;
            return (
              <div key={cat.id} className="card-surface overflow-hidden">
                <button
                  onClick={() => {
                    playPopSound();
                    setOpenCatId(openCatId === cat.id ? '' : cat.id);
                  }}
                  className="w-full p-4 flex items-center justify-between text-left gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">{cat.icon}</span>
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase text-[#00A896] block">
                        {cat.levelBadge}
                      </span>
                      <span className="font-black text-sm block truncate">{cat.title}</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#00C4B4]/15 text-[#00A896] text-[11px] font-black shrink-0">
                    {cat.words.length}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-3.5 pb-3.5 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                    <button
                      onClick={async () => {
                        const count = await bulkAddToVault(
                          cat.words.map((w) => ({
                            hr: w.hr,
                            srb: w.srb || w.hr,
                            it: w.it,
                            grammarTag: cat.levelBadge,
                            category: cat.title,
                          }))
                        );
                        playCorrectSound();
                        setBulkStatus(`✓ Aggiunte ${count} nuove parole da "${cat.title}" al tuo Vault SRS!`);
                      }}
                      className="w-full btn-neutral text-[11px] min-h-[36px] py-1.5 mb-1"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-[#58CC02]" /> Salva intero blocco ({cat.words.length} parole) nel Vault Flashcard
                    </button>

                    {cat.words.map((w, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-black text-sm text-[#0F172A] dark:text-white block truncate">
                            {w.hr}
                          </span>
                          <span className="text-xs font-bold text-slate-500 block truncate">
                            🇮🇹 {w.it}
                            {w.srb && w.srb !== w.hr ? ` · SRB: ${w.srb}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() =>
                              speakText(w.hr.split('(')[0].split('<->')[0].replace('/', ','), {
                                lang: 'hr-HR',
                                rate: 0.88,
                              })
                            }
                            className="p-2 rounded-xl bg-[#00C4B4] text-white"
                            aria-label="Ascolta"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleSaveWord(w, cat.title)}
                            className="p-2 rounded-xl bg-white dark:bg-slate-700 text-[#58CC02] border border-slate-200 dark:border-slate-600"
                            aria-label="Salva nel Vault"
                          >
                            {savedMap[w.hr] ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <BookmarkPlus className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
