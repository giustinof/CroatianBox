'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  Search,
  Star,
  Volume2,
  Sparkles,
  Plus,
  Trash2,
  RotateCw,
  Layers,
} from 'lucide-react';
import { db, addWordToVault, reviewVaultCard, recordActivity } from '@/lib/db';
import { speakText } from '@/lib/speech';
import { playCorrectSound, playErrorSound, playPopSound } from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

export default function VocabularyVaultPage() {
  const words = useLiveQuery(() => (db ? db.vault.orderBy('id').reverse().toArray() : []), []) || [];

  const [mode, setMode] = useState('list'); // 'list' | 'srs'
  const [query, setQuery] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [cardCursor, setCardCursor] = useState(0);

  // Quick Add Custom Phrase state
  const [showAdd, setShowAdd] = useState(false);
  const [newHr, setNewHr] = useState('');
  const [newIt, setNewIt] = useState('');
  const [newSrb, setNewSrb] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return words;
    return words.filter(
      (w) =>
        w.hr.toLowerCase().includes(q) ||
        w.it.toLowerCase().includes(q) ||
        (w.srb && w.srb.toLowerCase().includes(q))
    );
  }, [words, query]);

  const dueCards = useMemo(() => {
    const now = Date.now();
    const due = words.filter((w) => (w.nextReview || 0) <= now);
    return due.length > 0 ? due : words;
  }, [words]);

  const currentCard = dueCards[cardCursor % Math.max(1, dueCards.length)];

  const handleGrade = async (quality) => {
    if (!currentCard) return;
    if (quality >= 3) playCorrectSound();
    else playErrorSound();

    await reviewVaultCard(currentCard.id, quality);
    await recordActivity({ xp: 10, drillMins: 0.5 });
    setFlipped(false);
    setCardCursor((c) => c + 1);
  };

  const handleCreateCustom = async (e) => {
    e.preventDefault();
    if (!newHr.trim() || !newIt.trim()) return;
    await addWordToVault({
      hr: newHr.trim(),
      srb: newSrb.trim() || newHr.trim(),
      it: newIt.trim(),
      category: 'Personale',
      grammarTag: 'Aggiunto da te',
    });
    playCorrectSound();
    setNewHr('');
    setNewIt('');
    setNewSrb('');
    setShowAdd(false);
  };

  const handleDelete = async (id) => {
    if (!db) return;
    playPopSound();
    await db.vault.delete(id);
  };

  return (
    <div className="space-y-4">
      {/* Switcher Back to Slang or Stay in Vault */}
      <div className="grid grid-cols-2 gap-2">
        <Link href="/slang" onClick={() => playPopSound()} className="btn-neutral text-xs py-2.5">
          <Sparkles className="w-4 h-4 text-[#8338EC]" /> Slang & Psovke
        </Link>
        <div className="btn-adriatic text-xs py-2.5">
          <Layers className="w-4 h-4" /> Tuo Vault SRS ({words.length})
        </div>
      </div>

      {/* Mode Switch: List vs Tinder-Style SRS Audio Flashcards */}
      <div className="flex gap-2">
        <button
          onClick={() => {
            playPopSound();
            setMode('list');
          }}
          className={`flex-1 py-2.5 rounded-2xl text-xs font-black border-2 ${
            mode === 'list'
              ? 'bg-[#00A896]/15 border-[#00A896] text-[#00A896]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          📚 Archivio Parole ({words.length})
        </button>
        <button
          onClick={() => {
            playPopSound();
            setMode('srs');
            setFlipped(false);
            if (currentCard) speakText(currentCard.hr, { lang: 'hr-HR', rate: 0.95 });
          }}
          className={`flex-1 py-2.5 rounded-2xl text-xs font-black border-2 ${
            mode === 'srs'
              ? 'bg-[#FFB703]/20 border-[#FFB703] text-[#CC9200] dark:text-[#FFB703]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          🔥 Ripasso Flashcard SM-2
        </button>
      </div>

      {mode === 'list' ? (
        <>
          {/* Search + Add Bar */}
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca in Croato, Serbo o Italiano..."
                className="w-full pl-9 pr-3 py-3 rounded-2xl text-xs font-bold bg-white dark:bg-[#16213E] border-2 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#00A896]"
              />
            </div>
            <button
              onClick={() => setShowAdd(!showAdd)}
              className="btn-adriatic px-3.5"
              title="Aggiungi parola"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {showAdd && (
            <form onSubmit={handleCreateCustom} className="card-surface p-4 space-y-2.5 border-2 border-[#00A896]">
              <h3 className="text-xs font-black uppercase text-[#00A896]">
                Aggiungi Frase o Parola al Vault
              </h3>
              <input
                type="text"
                required
                placeholder="Frase Croata (HR)..."
                value={newHr}
                onChange={(e) => setNewHr(e.target.value)}
                className="w-full p-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800"
              />
              <input
                type="text"
                required
                placeholder="Traduzione Italiana..."
                value={newIt}
                onChange={(e) => setNewIt(e.target.value)}
                className="w-full p-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800"
              />
              <input
                type="text"
                placeholder="Variante Serba/Bosniaca (opzionale)..."
                value={newSrb}
                onChange={(e) => setNewSrb(e.target.value)}
                className="w-full p-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800"
              />
              <button type="submit" className="w-full btn-adriatic text-xs">
                Salva nel Vault Offline
              </button>
            </form>
          )}

          {/* Word Cards */}
          <div className="space-y-2.5">
            {filtered.map((item) => (
              <div key={item.id} className="card-surface p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="px-2 py-0.5 rounded-md bg-[#00A896]/15 text-[#00A896] text-[10px] font-black">
                        HR
                      </span>
                      {item.srb && item.srb !== item.hr && (
                        <span className="px-2 py-0.5 rounded-md bg-[#8338EC]/15 text-[#8338EC] text-[10px] font-black">
                          SRB: {item.srb}
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-slate-400">
                        {item.grammarTag}
                      </span>
                    </div>
                    <h4 className="text-base font-black">{item.hr}</h4>
                    <p className="text-xs font-bold text-slate-500">{item.it}</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => speakText(item.hr, { lang: 'hr-HR', rate: 0.95 })}
                      className="p-2.5 rounded-xl bg-[#00A896] text-white"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-[#FF4B4B]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Mastery Stars (0-5) */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${
                          (item.mastery || 0) >= star
                            ? 'text-[#FFB703] fill-[#FFB703]'
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-bold text-slate-400">
                    Intervallo SM-2: {item.interval || 1}g
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : currentCard ? (
        /* TINDER-STYLE SWIPE / TAP SRS AUDIO FLASHCARD REVIEW */
        <div className="space-y-4 py-2">
          <motion.div
            key={`${currentCard.id}-${flipped}`}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, info) => {
              if (info.offset.x > 90) handleGrade(5);
              else if (info.offset.x < -90) handleGrade(1);
            }}
            onClick={() => {
              playPopSound();
              setFlipped(!flipped);
              speakText(currentCard.hr, { lang: 'hr-HR', rate: 0.95 });
            }}
            className="card-surface min-h-[290px] p-6 flex flex-col items-center justify-center text-center cursor-pointer border-2 border-[#FFB703] shadow-xl select-none relative"
          >
            <span className="absolute top-4 left-4 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#FFB703]/20 text-[#CC9200]">
              {currentCard.grammarTag || 'SM-2 Audio Card'}
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakText(currentCard.hr, { lang: 'hr-HR', rate: 0.9 });
              }}
              className="p-4 rounded-full bg-[#00A896] text-white mb-4 shadow-md"
            >
              <Volume2 className="w-7 h-7" />
            </button>

            <h2 className="text-2xl font-black">{currentCard.hr}</h2>

            {flipped ? (
              <div className="mt-4 space-y-2">
                <p className="text-lg font-black text-[#00A896]">{currentCard.it}</p>
                {currentCard.srb && currentCard.srb !== currentCard.hr && (
                  <p className="text-xs font-bold text-[#8338EC]">
                    SRB / BIH: {currentCard.srb}
                  </p>
                )}
                {currentCard.example && (
                  <p className="text-xs italic text-slate-500">"{currentCard.example}"</p>
                )}
              </div>
            ) : (
              <p className="mt-6 text-xs font-bold text-slate-400 flex items-center gap-1">
                <RotateCw className="w-3.5 h-3.5" /> Tocca per girare (o trascina Destra/Sinistra)
              </p>
            )}
          </motion.div>

          {/* SM-2 Rating Buttons */}
          <div className="grid grid-cols-3 gap-2.5">
            <button onClick={() => handleGrade(1)} className="btn-flame text-xs py-3">
              Difficile (1g)
            </button>
            <button onClick={() => handleGrade(3)} className="btn-gold text-xs py-3">
              Buono (SM-2)
            </button>
            <button onClick={() => handleGrade(5)} className="btn-adriatic text-xs py-3">
              Facile ★
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center py-12">
          <DubroMascot mood="excited" size={90} />
          <p className="font-black mt-2">Nessuna carta nel Vault!</p>
        </div>
      )}
    </div>
  );
}
