'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Volume2,
  Turtle,
  PenTool,
  Mic,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { OFFICIAL_EXAMS } from '@/lib/examData';
import { CROATIAN_SPECIAL_CHARS } from '@/lib/foundationsData';
import { callCachedAI } from '@/lib/aiClient';
import { recordActivity } from '@/lib/db';
import { speakText, startSpeechRecognition } from '@/lib/speech';
import {
  playCorrectSound,
  playErrorSound,
  playPopSound,
  playStreakFanfare,
} from '@/lib/soundEffects';
import DubroMascot from '@/components/DubroMascot';

function shuffleExamOptions(options, correctIndex, seedStr) {
  const tagged = options.map((opt, idx) => ({
    opt,
    isCorrect: idx === correctIndex,
    key: `${seedStr}-${opt.length}-${opt.charCodeAt(0) || 0}-${idx}`,
  }));
  tagged.sort((a, b) => a.key.localeCompare(b.key));
  return {
    options: tagged.map((t) => t.opt),
    correctIndex: tagged.findIndex((t) => t.isCorrect),
  };
}

export default function OfficialCertificationExamPage() {
  const [selectedLevel, setSelectedLevel] = useState('A1');
  const [examStarted, setExamStarted] = useState(false);
  const [activeTab, setActiveTab] = useState('reading'); // 'reading' | 'listening' | 'writing' | 'speaking' | 'results'

  // Answers state
  const [readingAnswers, setReadingAnswers] = useState({});
  const [listeningAnswers, setListeningAnswers] = useState({});
  const [writingText, setWritingText] = useState('');
  const [speakingText, setSpeakingText] = useState('');
  const [micActive, setMicActive] = useState(false);

  // AI Official Examiner Results
  const [evaluating, setEvaluating] = useState(false);
  const [writingGrade, setWritingGrade] = useState(null);
  const [speakingGrade, setSpeakingGrade] = useState(null);
  const [finalReport, setFinalReport] = useState(null);

  const exam = OFFICIAL_EXAMS[selectedLevel];

  const preparedReading = useMemo(
    () =>
      exam.reading.map((q) => ({
        ...q,
        shuffled: shuffleExamOptions(q.options, q.correctIndex, q.id),
      })),
    [exam]
  );

  const preparedListening = useMemo(
    () =>
      exam.listening.map((q) => ({
        ...q,
        shuffled: shuffleExamOptions(q.options, q.correctIndex, q.id),
      })),
    [exam]
  );

  const startExam = (lvl) => {
    playPopSound();
    setSelectedLevel(lvl);
    setReadingAnswers({});
    setListeningAnswers({});
    setWritingText('');
    setSpeakingText('');
    setWritingGrade(null);
    setSpeakingGrade(null);
    setFinalReport(null);
    setActiveTab('reading');
    setExamStarted(true);
  };

  const writingWordsCount = writingText.trim() ? writingText.trim().split(/\s+/).length : 0;
  const speakingWordsCount = speakingText.trim() ? speakingText.trim().split(/\s+/).length : 0;

  const toggleExamMic = () => {
    if (micActive) return;
    setMicActive(true);
    startSpeechRecognition({
      lang: 'hr-HR',
      interimResults: true,
      onResult: ({ transcript, isFinal }) => {
        if (isFinal && transcript) {
          setSpeakingText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      },
      onEnd: () => setMicActive(false),
      onError: () => setMicActive(false),
    });
  };

  const submitFullExam = async () => {
    setEvaluating(true);
    playPopSound();

    // 1. Score Reading (0-100)
    let rCorrect = 0;
    for (const q of preparedReading) {
      if (readingAnswers[q.id] === q.shuffled.correctIndex) rCorrect++;
    }
    const readingScore = Math.round((rCorrect / preparedReading.length) * 100);

    // 2. Score Listening (0-100)
    let lCorrect = 0;
    for (const q of preparedListening) {
      if (listeningAnswers[q.id] === q.shuffled.correctIndex) lCorrect++;
    }
    const listeningScore = Math.round((lCorrect / preparedListening.length) * 100);

    // 3. Grade Writing with Gemini 3.5 Croaticum Official Examiner
    const wEval = await callCachedAI(
      '/api/ai/evaluate',
      {
        examMode: true,
        cefrLevel: selectedLevel,
        promptIt: exam.writing.promptIt,
        userComposition: writingText.trim() || '(Nessun testo inserito)',
      },
      { useCache: false }
    );
    setWritingGrade(wEval);
    const writingScore = Number(wEval?.score ?? 0);

    // 4. Grade Speaking with Gemini 3.5 Croaticum Official Examiner
    const sEval = await callCachedAI(
      '/api/ai/evaluate',
      {
        examMode: true,
        cefrLevel: `${selectedLevel} (Prova Orale Govorenje)`,
        promptIt: exam.speaking.promptIt,
        spokenHr: speakingText.trim() || '(Nessuna risposta orale registrata)',
      },
      { useCache: false }
    );
    setSpeakingGrade(sEval);
    const speakingScore = Number(sEval?.score ?? 0);

    const overallScore = Math.round(
      (readingScore + listeningScore + writingScore + speakingScore) / 4
    );
    const allSectionsPassed =
      readingScore >= 60 &&
      listeningScore >= 60 &&
      writingScore >= 60 &&
      speakingScore >= 60;

    setFinalReport({
      readingScore,
      listeningScore,
      writingScore,
      speakingScore,
      overallScore,
      passed: allSectionsPassed,
    });

    setEvaluating(false);
    setActiveTab('results');

    if (allSectionsPassed) {
      playStreakFanfare();
      await recordActivity({ xp: 200, gems: 50, readingMins: 12, roleplayMins: 10, drillMins: 10 });
    } else {
      playErrorSound();
      await recordActivity({ xp: 60, gems: 10, readingMins: 8, drillMins: 6 });
    }
  };

  if (!examStarted) {
    return (
      <div className="space-y-4 pb-6 max-w-full overflow-x-hidden">
        <div className="rounded-3xl p-5 bg-gradient-to-br from-[#0B132B] via-[#1E293B] to-[#028090] text-white border-b-4 border-[#091024] shadow-lg flex items-center gap-3.5">
          <DubroMascot mood="sunglasses" size={82} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFC800] text-slate-950 text-[10px] font-black uppercase">
              CROATICUM STANDARD · 4 ABILITÀ
            </span>
            <h1 className="text-xl font-black leading-tight mt-1">
              Centro Esami Ufficiali (A1 → B2)
            </h1>
            <p className="text-xs font-bold text-white/85 mt-1">
              Simula un vero esame di certificazione ufficiale di lingua croata: Lettura (Čitanje), Ascolto (Slušanje), Scrittura (Pisanje) e Parlato (Govorenje) corretti dall’Esaminatore AI!
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <Link href="/" className="text-xs font-black text-[#00A896] flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" /> Torna al Percorso 270 Lezioni
          </Link>
          <span className="text-[11px] font-black text-slate-400">Soglia: ≥60% in tutte le 4 prove</span>
        </div>

        <div className="space-y-3">
          {Object.values(OFFICIAL_EXAMS).map((ex) => (
            <div key={ex.level} className="card-surface p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#00C4B4]/15 text-[#00A896] text-[11px] font-black uppercase">
                    CERTIFICAZIONE {ex.level} · {ex.durationLabel}
                  </span>
                  <h2 className="text-base font-black mt-1">{ex.title}</h2>
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                    {ex.subtitle}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-black">
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">📖 4 Testi</div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">👂 4 Audio</div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">
                  ✍️ {ex.writing.minWords}+ par.
                </div>
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">🎙️ Orale AI</div>
              </div>

              <button onClick={() => startExam(ex.level)} className="w-full btn-adriatic text-sm">
                <Award className="w-4 h-4" /> Inizia Simulazione Ufficiale {ex.level}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8 max-w-full overflow-x-hidden">
      {/* Exam Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => setExamStarted(false)}
          className="px-3 py-1.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs font-black flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" /> Esci
        </button>
        <span className="text-xs font-black uppercase text-[#00A896]">
          Esame Ufficiale {exam.level}
        </span>
      </div>

      {/* 4-Section Switcher */}
      {activeTab !== 'results' && (
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { id: 'reading', label: '1. Čitanje', done: Object.keys(readingAnswers).length === 4 },
            { id: 'listening', label: '2. Slušanje', done: Object.keys(listeningAnswers).length === 4 },
            { id: 'writing', label: '3. Pisanje', done: writingWordsCount >= exam.writing.minWords },
            { id: 'speaking', label: '4. Govorenje', done: speakingWordsCount >= exam.speaking.minWords },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => {
                playPopSound();
                setActiveTab(t.id);
              }}
              className={`py-2 px-1.5 rounded-2xl text-[11px] font-black border-2 border-b-4 transition-all truncate ${
                activeTab === t.id
                  ? 'bg-[#00C4B4] text-white border-[#028090]'
                  : t.done
                  ? 'bg-[#58CC02]/15 text-[#3B8C00] dark:text-[#58CC02] border-[#58CC02]'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              {t.done ? '✓ ' : ''}
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* SECTION 1: READING */}
      {activeTab === 'reading' && (
        <div className="space-y-4">
          <div className="card-surface p-4 border-l-4 border-l-[#00C4B4]">
            <h2 className="text-base font-black flex items-center gap-1.5">
              <BookOpen className="w-5 h-5 text-[#00A896]" /> Prova 1/4: Čitanje (Comprensione Scritta)
            </h2>
            <p className="text-xs font-bold text-slate-500 mt-0.5">
              Leggi attentamente i 4 documenti autentici in croato (senza aiuti audio, proprio come all’esame!) e rispondi alle domande.
            </p>
          </div>

          {preparedReading.map((q, qIdx) => (
            <div key={q.id} className="card-surface p-4 space-y-3">
              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                Testo {qIdx + 1} · {q.docType}
              </span>
              <p className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/90 text-sm font-bold leading-relaxed">
                {q.textHr}
              </p>
              <div>
                <p className="text-sm font-black">{q.questionHr}</p>
                <p className="text-xs font-bold text-slate-400">({q.questionIt})</p>
              </div>
              <div className="space-y-2">
                {q.shuffled.options.map((opt, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      playPopSound();
                      setReadingAnswers((prev) => ({ ...prev, [q.id]: idx }));
                    }}
                    className={`w-full text-left p-3 rounded-2xl border-2 border-b-4 text-xs font-extrabold transition-all ${
                      readingAnswers[q.id] === idx
                        ? 'bg-[#1CB0F6]/15 border-[#1CB0F6]'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <button onClick={() => setActiveTab('listening')} className="w-full btn-green">
            Prosegui alla Prova 2: Slušanje (Ascolto) →
          </button>
        </div>
      )}

      {/* SECTION 2: LISTENING */}
      {activeTab === 'listening' && (
        <div className="space-y-4">
          <div className="card-surface p-4 border-l-4 border-l-[#1CB0F6]">
            <h2 className="text-base font-black flex items-center gap-1.5">
              <Volume2 className="w-5 h-5 text-[#1CB0F6]" /> Prova 2/4: Slušanje (Comprensione Orale)
            </h2>
            <p className="text-xs font-bold text-slate-500 mt-0.5">
              Il testo non è visibile! Ascolta ciascuna traccia (massimo 2 ascolti consigliati come all’esame reale) e scegli la risposta corretta.
            </p>
          </div>

          {preparedListening.map((q, qIdx) => (
            <div key={q.id} className="card-surface p-4 space-y-3">
              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-[#1CB0F6]/15 text-[#1CB0F6]">
                Traccia Audio {qIdx + 1} · {q.contextIt}
              </span>

              <div className="flex gap-2">
                <button
                  onClick={() => speakText(q.audioHr, { lang: 'hr-HR', rate: 0.8 })}
                  className="btn-neutral px-3 text-xs"
                >
                  <Turtle className="w-4 h-4 text-[#00C4B4]" /> 0.8x
                </button>
                <button
                  onClick={() => speakText(q.audioHr, { lang: 'hr-HR', rate: 1.0 })}
                  className="btn-sky flex-1 text-xs"
                >
                  <Volume2 className="w-4 h-4" /> Riproduci Traccia {qIdx + 1}
                </button>
              </div>

              <p className="text-sm font-black">{q.questionIt}</p>

              <div className="space-y-2">
                {q.shuffled.options.map((opt, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      playPopSound();
                      setListeningAnswers((prev) => ({ ...prev, [q.id]: idx }));
                    }}
                    className={`w-full text-left p-3 rounded-2xl border-2 border-b-4 text-xs font-extrabold transition-all ${
                      listeningAnswers[q.id] === idx
                        ? 'bg-[#1CB0F6]/15 border-[#1CB0F6]'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <button onClick={() => setActiveTab('writing')} className="w-full btn-green">
            Prosegui alla Prova 3: Pisanje (Scrittura) →
          </button>
        </div>
      )}

      {/* SECTION 3: WRITING */}
      {activeTab === 'writing' && (
        <div className="space-y-4">
          <div className="card-surface p-4 border-l-4 border-l-[#CE82FF] space-y-2">
            <h2 className="text-base font-black flex items-center gap-1.5">
              <PenTool className="w-5 h-5 text-[#CE82FF]" /> {exam.writing.titleIt}
            </h2>
            <p className="text-xs font-black text-slate-700 dark:text-slate-200">
              🇭🇷 {exam.writing.promptHr}
            </p>
            <p className="text-xs font-bold text-slate-500">🇮🇹 {exam.writing.promptIt}</p>
          </div>

          <div className="card-surface p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-black">
              <span>Il tuo elaborato in croato:</span>
              <span
                className={
                  writingWordsCount >= exam.writing.minWords
                    ? 'text-[#58CC02]'
                    : 'text-[#F59E0B]'
                }
              >
                {writingWordsCount} / {exam.writing.minWords}+ parole
              </span>
            </div>

            <textarea
              rows={7}
              value={writingText}
              onChange={(e) => setWritingText(e.target.value)}
              placeholder={exam.writing.starterHintHr}
              className="duo-input min-h-[160px] text-sm leading-relaxed"
            />

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-black text-slate-400 mr-1">Accenti HR:</span>
              {CROATIAN_SPECIAL_CHARS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    playPopSound();
                    setWritingText((prev) => prev + ch);
                  }}
                  className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 border-b-4 font-black text-sm"
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          <button onClick={() => setActiveTab('speaking')} className="w-full btn-green">
            Prosegui alla Prova 4: Govorenje (Esame Orale) →
          </button>
        </div>
      )}

      {/* SECTION 4: SPEAKING & SUBMIT */}
      {activeTab === 'speaking' && (
        <div className="space-y-4">
          <div className="card-surface p-4 border-l-4 border-l-[#FF5A36] space-y-2">
            <h2 className="text-base font-black flex items-center gap-1.5">
              <Mic className="w-5 h-5 text-[#FF5A36]" /> {exam.speaking.titleIt}
            </h2>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black text-slate-700 dark:text-slate-200">
                🇭🇷 {exam.speaking.promptHr}
              </p>
              <button
                onClick={() => speakText(exam.speaking.promptHr, { lang: 'hr-HR', rate: 0.95 })}
                className="p-2 rounded-xl bg-[#00C4B4] text-white shrink-0"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs font-bold text-slate-500">🇮🇹 {exam.speaking.promptIt}</p>
          </div>

          <div className="card-surface p-4 space-y-3">
            <button
              onClick={toggleExamMic}
              className={`w-full py-4 ${micActive ? 'btn-flame animate-pulse' : 'btn-adriatic'}`}
            >
              <Mic className="w-5 h-5" />
              <span>
                {micActive
                  ? 'Registrazione in corso... Parla in croato!'
                  : 'Tocca e Parla all’Esaminatore (puoi premere più volte)'}
              </span>
            </button>

            <div className="flex items-center justify-between text-xs font-black">
              <span>Trascrizione risposta orale (modificabile se il mic taglia una parola):</span>
              <span
                className={
                  speakingWordsCount >= exam.speaking.minWords
                    ? 'text-[#58CC02]'
                    : 'text-[#F59E0B]'
                }
              >
                {speakingWordsCount} / {exam.speaking.minWords}+ parole
              </span>
            </div>

            <textarea
              rows={4}
              value={speakingText}
              onChange={(e) => setSpeakingText(e.target.value)}
              placeholder="La tua presentazione orale apparirà qui mentre parli..."
              className="duo-input text-sm"
            />
          </div>

          <button
            onClick={submitFullExam}
            disabled={evaluating}
            className="w-full btn-green text-base py-4"
          >
            <Sparkles className="w-5 h-5" />
            {evaluating
              ? 'Commissione AI Croaticum in valutazione (Scritto + Orale)...'
              : `Consegna Esame Ufficiale ${exam.level} & Ricevi Certificato`}
          </button>
        </div>
      )}

      {/* FINAL CERTIFICATE & DETAILED FEEDBACK */}
      {activeTab === 'results' && finalReport && (
        <div className="space-y-4">
          <div
            className={`rounded-3xl p-5 border-2 border-b-4 text-center space-y-3 ${
              finalReport.passed
                ? 'bg-gradient-to-br from-[#D7FFB8] to-[#E6FFFA] dark:from-[#58CC02]/25 dark:to-[#00C4B4]/20 border-[#58CC02]'
                : 'bg-[#FFDFE0] dark:bg-[#FF5A36]/20 border-[#FF5A36]'
            }`}
          >
            <DubroMascot mood={finalReport.passed ? 'sunglasses' : 'thinking'} size={105} className="mx-auto" />
            <span className="inline-block px-3 py-1 rounded-full bg-white/80 dark:bg-slate-900 text-xs font-black uppercase">
              {finalReport.passed
                ? `🎓 CERTIFICATO UFFICIALE ${exam.level} SUPERATO!`
                : `ESAME ${exam.level} NON ANCORA SUPERATO (Serve ≥60% in ogni prova)`}
            </span>
            <h2 className="text-3xl font-black">Media Totale: {finalReport.overallScore}/100</h2>

            <div className="grid grid-cols-2 gap-2 text-left pt-2">
              {[
                { label: '📖 1. Čitanje (Lettura)', score: finalReport.readingScore },
                { label: '👂 2. Slušanje (Ascolto)', score: finalReport.listeningScore },
                { label: '✍️ 3. Pisanje (Scrittura)', score: finalReport.writingScore },
                { label: '🎙️ 4. Govorenje (Parlato)', score: finalReport.speakingScore },
              ].map((sec) => (
                <div
                  key={sec.label}
                  className="p-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700"
                >
                  <span className="text-[11px] font-black block">{sec.label}</span>
                  <span
                    className={`text-lg font-black ${
                      sec.score >= 60 ? 'text-[#58CC02]' : 'text-[#FF5A36]'
                    }`}
                  >
                    {sec.score}% {sec.score >= 60 ? '✓' : '✗'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {writingGrade && (
            <div className="card-surface p-4 space-y-2.5 border-l-4 border-l-[#CE82FF]">
              <h3 className="text-sm font-black flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#CE82FF]" /> Valutazione Esaminatore AI — Pisanje ({finalReport.writingScore}/100)
              </h3>
              {writingGrade.errorInfo && writingGrade.offlineFallback && (
                <div className="p-2.5 rounded-xl bg-amber-500/15 text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>{writingGrade.errorInfo.titleIt}: {writingGrade.errorInfo.detailIt}</span>
                </div>
              )}
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                <strong>Giudizio:</strong> {writingGrade.examinerVerdictIt}
              </p>
              {writingGrade.strengthsIt && (
                <p className="text-xs font-bold text-[#3B8C00] dark:text-[#58CC02]">
                  ✓ Punti di forza: {writingGrade.strengthsIt}
                </p>
              )}
              {Array.isArray(writingGrade.mistakesIt) && writingGrade.mistakesIt.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] font-black uppercase text-[#FF5A36]">Correzioni:</span>
                  {writingGrade.mistakesIt.map((m, idx) => (
                    <p key={idx} className="text-xs font-bold">• {m}</p>
                  ))}
                </div>
              )}
              {writingGrade.correctedHr && (
                <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs space-y-1">
                  <span className="font-black uppercase text-[#00A896] block">
                    Versione Croata Impeccabile Modello:
                  </span>
                  <p className="font-bold">{writingGrade.correctedHr}</p>
                </div>
              )}
            </div>
          )}

          {speakingGrade && (
            <div className="card-surface p-4 space-y-2.5 border-l-4 border-l-[#FF5A36]">
              <h3 className="text-sm font-black flex items-center gap-1.5">
                <Mic className="w-4 h-4 text-[#FF5A36]" /> Valutazione Esaminatore AI — Govorenje ({finalReport.speakingScore}/100)
              </h3>
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                <strong>Giudizio:</strong> {speakingGrade.examinerVerdictIt}
              </p>
              {Array.isArray(speakingGrade.mistakesIt) &&
                speakingGrade.mistakesIt.map((m, idx) => (
                  <p key={idx} className="text-xs font-bold">• {m}</p>
                ))}
              {speakingGrade.correctedHr && (
                <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs space-y-1">
                  <span className="font-black uppercase text-[#00A896] block">
                    Come lo direbbe un candidato da 100/100:
                  </span>
                  <p className="font-bold">{speakingGrade.correctedHr}</p>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button onClick={() => startExam(exam.level)} className="btn-neutral text-xs">
              <RotateCcw className="w-4 h-4" /> Ripeti Esame {exam.level}
            </button>
            <button onClick={() => setExamStarted(false)} className="btn-adriatic text-xs">
              <Award className="w-4 h-4" /> Tutti i Livelli Esame
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
