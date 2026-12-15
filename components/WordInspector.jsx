'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Volume2, BookmarkPlus, Check, X, Globe2 } from 'lucide-react';
import { GLOSSARY_DICTIONARY } from '@/lib/seedData';
import { speakText } from '@/lib/speech';
import { addWordToVault } from '@/lib/db';
import { playPopSound, playCorrectSound } from '@/lib/soundEffects';

function lookupWord(rawWord, fullSentenceIt = '') {
  const cleaned = rawWord
    .toLowerCase()
    .replace(/[^\p{L}]/gu, '')
    .trim();

  if (GLOSSARY_DICTIONARY[cleaned]) {
    return {
      hr: rawWord.replace(/[.,!?"]/g, ''),
      ...GLOSSARY_DICTIONARY[cleaned],
    };
  }

  // Heuristic morphological hints when word is outside static mini-dictionary
  let grammarTag = 'Vocabolo dal dialogo';
  if (cleaned.endsWith('om') || cleaned.endsWith('em')) {
    grammarTag = 'Probabile Strumentale sing. (-om/-em)';
  } else if (cleaned.endsWith('ima') || cleaned.endsWith('ama')) {
    grammarTag = 'Dativo / Locativo / Strumentale plurale';
  } else if (cleaned.endsWith('ti') || cleaned.endsWith('ći')) {
    grammarTag = 'Verbo all’Infinito (-ti/-ći)';
  } else if (cleaned.endsWith('ao') || cleaned.endsWith('la') || cleaned.endsWith('li')) {
    grammarTag = 'Participio Passato (Perfekt / Condizionale)';
  } else if (cleaned.endsWith('u')) {
    grammarTag = 'Accusativo femm. o Locativo/Dativo masc. (-u)';
  }

  return {
    hr: rawWord.replace(/[.,!?"]/g, ''),
    srb: rawWord.replace(/[.,!?"]/g, '').replace(/ije/g, 'e').replace(/je/g, 'e'),
    it: fullSentenceIt ? `Nel contesto: "${fullSentenceIt}"` : 'Parola chiave croata',
    grammarTag,
  };
}

export function InteractiveSentence({
  hrText,
  itText = '',
  srbText = '',
  showBcsCompare = false,
  className = '',
}) {
  const [selected, setSelected] = useState(null);
  const [savedState, setSavedState] = useState(null);

  const tokens = (hrText || '').split(/\s+/).filter(Boolean);

  const handleTapWord = (token) => {
    playPopSound();
    const info = lookupWord(token, itText);
    setSelected({
      ...info,
      example: hrText,
      sentenceIt: itText,
    });
    setSavedState(null);
    speakText(info.hr, { lang: 'hr-HR', rate: 0.9 });
  };

  const handleSave = async () => {
    if (!selected) return;
    const status = await addWordToVault({
      hr: selected.hr,
      srb: selected.srb,
      it: selected.it,
      grammarTag: selected.grammarTag,
      example: selected.example,
      category: 'Inspector',
    });
    playCorrectSound();
    setSavedState(status);
  };

  return (
    <>
      <div className={className}>
        <div className="flex flex-wrap gap-x-1.5 gap-y-1 leading-relaxed">
          {tokens.map((tok, idx) => (
            <button
              key={`${tok}-${idx}`}
              type="button"
              onClick={() => handleTapWord(tok)}
              className="text-left font-extrabold border-b-2 border-dotted border-[#00A896]/60 hover:bg-[#00A896]/15 active:scale-95 rounded px-0.5 transition-all"
            >
              {tok}
            </button>
          ))}
        </div>
        {showBcsCompare && srbText && srbText !== hrText && (
          <p className="mt-1.5 text-xs font-bold text-[#8338EC] dark:text-purple-300 flex items-center gap-1">
            <Globe2 className="w-3.5 h-3.5 shrink-0" />
            <span>SRB/BIH: {srbText}</span>
          </p>
        )}
      </div>

      {/* Bottom Sheet Word Inspector */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end justify-center p-3"
          >
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#16213E] rounded-3xl p-5 border-2 border-[#00A896] shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#00A896]/15 text-[#00A896] mb-1">
                    {selected.grammarTag}
                  </span>
                  <h4 className="text-2xl font-black text-[#0B132B] dark:text-white">
                    {selected.hr}
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => speakText(selected.hr, { lang: 'hr-HR', rate: 0.85 })}
                    className="p-3 rounded-2xl bg-[#00A896] text-white border-b-4 border-[#028090] active:translate-y-[2px]"
                    aria-label="Ascolta parola"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setSelected(null)}
                    className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800"
                    aria-label="Chiudi"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-2 text-sm">
                <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
                  <span className="text-xs font-bold uppercase text-slate-400 block">
                    Significato Italiano
                  </span>
                  <p className="font-extrabold text-base">{selected.it}</p>
                </div>

                <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-[#8338EC]/10 text-[#8338EC] dark:text-purple-300 text-xs font-bold">
                  <span>Variante SRB / Ekavica:</span>
                  <span className="font-black">{selected.srb || selected.hr}</span>
                </div>
              </div>

              <button
                onClick={handleSave}
                disabled={Boolean(savedState)}
                className="mt-4 w-full btn-adriatic"
              >
                {savedState === 'added' ? (
                  <>
                    <Check className="w-5 h-5" /> Salvato nel tuo Vault!
                  </>
                ) : savedState === 'exists' ? (
                  <>
                    <Check className="w-5 h-5" /> Già presente nel Vault
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-5 h-5" /> + Salva nel Vault (SRS)
                  </>
                )}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
