'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Mic,
  Volume2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  History,
  Globe2,
  BookMarked,
  Headphones,
  Turtle,
} from 'lucide-react';
import { db, recordActivity } from '@/lib/db';
import { recordSkillOutcome } from '@/lib/adaptiveEngine';
import { callCachedAI } from '@/lib/aiClient';
import { speakText, startSpeechRecognition } from '@/lib/speech';
import { playCorrectSound, playPopSound } from '@/lib/soundEffects';
import { InteractiveSentence } from '@/components/WordInspector';
import DubroMascot from '@/components/DubroMascot';

const PERSONAS = [
  {
    id: 'beginner-luka',
    title: '🌱 Luka — Amico Paziente (Facile Zero/A1)',
    badge: 'Da Zero · Frasi Brevi & Lente',
    prompt:
      'Sei Luka, un amico croato super paziente che parla con un principiante assoluto italiano (livello A0/A1). Usa frasi brevissime di 4-7 parole con il vocabolario base (Bok, kako si, kava, more, odakle si), incoraggia sempre e spiega con dolcezza.',
    greetingHr: 'Bok! Ja sam Luka. Kako si danas? Piješ li kavu ili čaj?',
    greetingIt: 'Ciao! Io sono Luka. Come stai oggi? Bevi caffè o tè?',
    starters: [
      'Bok Luka! Dobro sam, pijem kavu!',
      'Ja sam iz Italije i učim hrvatski.',
      'Volim more i vrući čaj, hvala!',
    ],
  },
  {
    id: 'split-riva',
    title: '☕ Ante — Caffè sulla Riva di Spalato',
    badge: 'A1–B1 · Chill & Dalmazia',
    prompt:
      'Sei Ante, un amico croato di 30 anni seduto a bere il caffè sulla Riva di Spalato. Sei caloroso, usi espressioni autentiche (brate, polako, baciti đir, kužiš) e fai domande naturali.',
    greetingHr: 'Bog prika! Sjedni, naručio sam nam kavu. Što ima novo kod tebe?',
    greetingIt: 'Ciao amico! Siediti, ci ho ordinato il caffè. Che novità ci sono?',
    starters: [
      'Sve je super, upravo pijem kavu!',
      'Idemo poslije na plažu ili u centar?',
      'Možeš li govoriti malo sporije?',
    ],
  },
  {
    id: 'zagreb-nightout',
    title: '🍻 Maja — Serata a Zagabria',
    badge: 'A2–B2 · Urbano & Cuga',
    prompt:
      'Sei Maja di Zagabria in un pub in via Tkalčićeva. Parli croato urbano moderno (stari, buraz, kužiš, cuga, špica).',
    greetingHr: 'Ej stari, napokon petak! Hoćemo uzeti po jedno pivo? Kakav ti je bio tjedan?',
    greetingIt: 'Ehi vecchio mio, finalmente venerdì! Prendiamo una birra? Com’è andata la settimana?',
    starters: [
      'Može hladno pivo, bio sam jako zauzet!',
      'Idemo večeras na ćevape s ekipom?',
    ],
  },
];

export default function RoleplayStudioPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const savedSessions =
    useLiveQuery(() => (db ? db.roleplay_sessions.orderBy('id').reverse().limit(8).toArray() : []), []) ||
    [];

  const [persona, setPersona] = useState(PERSONAS[0]);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [openFeedbackIdx, setOpenFeedbackIdx] = useState({});
  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  useEffect(() => {
    startNewSession(PERSONAS[0], false);
  }, []);

  const startNewSession = async (chosenPersona, speakNow = true) => {
    setPersona(chosenPersona);
    const firstTurn = {
      role: 'model',
      hr: chosenPersona.greetingHr,
      it: chosenPersona.greetingIt,
      timestamp: Date.now(),
    };
    setMessages([firstTurn]);
    setOpenFeedbackIdx({});
    setSessionId(null);
    if (speakNow) {
      speakText(chosenPersona.greetingHr, {
        lang: 'hr-HR',
        rate: chosenPersona.id === 'beginner-luka' ? 0.85 : profile?.speechRate || 1.0,
      });
    }
  };

  const persistSession = async (updatedMessages) => {
    if (!db) return;
    if (!sessionId) {
      const id = await db.roleplay_sessions.add({
        scenarioTitle: persona.title,
        messages: updatedMessages,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      setSessionId(id);
    } else {
      await db.roleplay_sessions.update(sessionId, {
        messages: updatedMessages,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleUserTurn = async (spokenHr) => {
    if (!spokenHr.trim()) return;
    const withUser = [
      ...messages,
      { role: 'user', hr: spokenHr.trim(), timestamp: Date.now() },
    ];
    setMessages(withUser);
    setLiveTranscript('');
    setTypedInput('');
    setLoadingAI(true);

    const res = await callCachedAI(
      '/api/ai/roleplay',
      {
        userMessage: spokenHr.trim(),
        scenarioPrompt: persona.prompt,
        history: withUser.map((m) => ({ role: m.role, text: m.hr })),
      },
      { useCache: false }
    );

    setLoadingAI(false);
    if (res?.offlineFallback && res?.errorInfo) {
      setAiError(res.errorInfo);
    } else {
      setAiError(null);
    }

    const aiMsg = {
      role: 'model',
      hr: res.replyHr || 'Super! Pričaj mi još malo o tome.',
      it: res.replyIt || 'Ottimo! Raccontami ancora un po’.',
      coach: {
        localUpgradeHr: res.localUpgradeHr,
        localUpgradeIt: res.localUpgradeIt,
        corrections: res.corrections || [],
        regionalTip: res.regionalTip,
      },
      timestamp: Date.now(),
    };

    const full = [...withUser, aiMsg];
    setMessages(full);
    await persistSession(full);

    speakText(aiMsg.hr, {
      lang: 'hr-HR',
      rate: persona.id === 'beginner-luka' ? 0.85 : profile?.speechRate || 1.0,
    });
    playCorrectSound();

    await recordActivity({ xp: 20, gems: 5, roleplayMins: 3 });

    if (res.detectedErrorTag) {
      await recordSkillOutcome({
        tag: res.detectedErrorTag,
        isCorrect: false,
        missedPhrase: res.localUpgradeHr || spokenHr,
      });
    } else {
      await recordSkillOutcome({ skillId: 'clitic_order', isCorrect: true });
    }
  };

  const toggleMic = () => {
    if (listening || loadingAI) return;
    setListening(true);
    setLiveTranscript('');

    startSpeechRecognition({
      lang: 'hr-HR',
      interimResults: true,
      onResult: ({ transcript, isFinal }) => {
        setLiveTranscript(transcript);
        if (isFinal && transcript) {
          handleUserTurn(transcript);
        }
      },
      onEnd: () => setListening(false),
      onError: () => setListening(false),
    });
  };

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Contained 4-Button Cluster Nav (Zero Horizontal Overflow) */}
      <div className="grid grid-cols-4 gap-1.5">
        <div className="py-2 px-1 rounded-2xl bg-[#00C4B4] text-white border-b-4 border-[#028090] text-[11px] font-black text-center truncate">
          🎙️ Roleplay
        </div>
        <Link
          href="/slang"
          onClick={() => playPopSound()}
          className="py-2 px-1 rounded-2xl bg-white dark:bg-[#16213E] border-2 border-slate-200 dark:border-slate-700 text-[11px] font-black text-center truncate"
        >
          🌶️ Slang
        </Link>
        <Link
          href="/vault"
          onClick={() => playPopSound()}
          className="py-2 px-1 rounded-2xl bg-white dark:bg-[#16213E] border-2 border-slate-200 dark:border-slate-700 text-[11px] font-black text-center truncate"
        >
          📚 Vault
        </Link>
        <Link
          href="/audio-walk"
          onClick={() => playPopSound()}
          className="py-2 px-1 rounded-2xl bg-white dark:bg-[#16213E] border-2 border-slate-200 dark:border-slate-700 text-[11px] font-black text-center truncate"
        >
          🎧 Auto
        </Link>
      </div>

      {/* Header */}
      {aiError && (
        <div className="p-3 rounded-2xl bg-[#FF5A36]/15 border-2 border-[#FF5A36] text-xs font-bold space-y-1">
          <p className="font-black text-[#FF5A36]">⚠️ {aiError.titleIt}</p>
          <p>{aiError.detailIt}</p>
          <Link href="/settings" className="inline-block underline font-black text-[#00A896]">
            Apri Impostazioni & Test AI →
          </Link>
        </div>
      )}
      <div className="card-surface p-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <DubroMascot mood={listening ? 'excited' : 'happy'} size={62} />
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase text-[#00A896] block">
              {persona.badge}
            </span>
            <h1 className="text-sm font-black leading-tight truncate">{persona.title}</h1>
          </div>
        </div>

        <button
          onClick={() => setShowHistoryDrawer(!showHistoryDrawer)}
          className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 shrink-0"
          title="Cronologia"
        >
          <History className="w-5 h-5 text-[#00C4B4]" />
        </button>
      </div>

      {/* Wrapped Persona Selector (Zero Horizontal Scroll Overflow) */}
      <div className="grid grid-cols-1 gap-1.5">
        {PERSONAS.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              playPopSound();
              startNewSession(p, true);
            }}
            className={`w-full text-left px-3.5 py-2.5 rounded-2xl text-xs font-black border-2 border-b-4 transition-all flex items-center justify-between gap-2 ${
              persona.id === p.id
                ? 'bg-[#00C4B4]/15 text-[#008C7E] dark:text-[#00C4B4] border-[#00C4B4]'
                : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
            }`}
          >
            <span className="truncate">{p.title}</span>
            <span className="text-[10px] opacity-75 shrink-0">{p.badge.split('·')[0]}</span>
          </button>
        ))}
      </div>

      {showHistoryDrawer && (
        <div className="card-surface p-3.5 space-y-2 border-2 border-[#00C4B4]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-[#00A896]">
              Conversazioni Salvate ({savedSessions.length})
            </span>
            <button
              onClick={() => startNewSession(persona, true)}
              className="text-xs font-black flex items-center gap-1 text-[#FF5A36]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Nuova
            </button>
          </div>
          {savedSessions.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                playPopSound();
                setSessionId(s.id);
                setMessages(s.messages || []);
                setShowHistoryDrawer(false);
              }}
              className="w-full text-left p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs font-bold"
            >
              <span className="truncate">{s.scenarioTitle}</span>
              <span className="text-[10px] text-slate-400 shrink-0">
                {s.messages?.length || 0} msg
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="space-y-3">
        {messages.map((msg, idx) => {
          const isOpen = Boolean(openFeedbackIdx[idx]);
          return (
            <div
              key={idx}
              className={`rounded-3xl p-4 space-y-2 ${
                msg.role === 'user'
                  ? 'bg-[#1CB0F6] text-white ml-6 border-b-4 border-[#1180B5]'
                  : 'card-surface mr-3'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase opacity-75">
                  {msg.role === 'user' ? 'Tu' : 'Partner Croato (Tocca le parole)'}
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => speakText(msg.hr, { lang: 'hr-HR', rate: 0.75 })}
                    className="p-1.5 rounded-xl bg-black/10"
                    title="Lento"
                  >
                    <Turtle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => speakText(msg.hr, { lang: 'hr-HR', rate: 1.0 })}
                    className="p-1.5 rounded-xl bg-black/10"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {msg.role === 'model' ? (
                <InteractiveSentence
                  hrText={msg.hr}
                  itText={msg.it}
                  showBcsCompare={profile?.regionalMode === 'BCS'}
                  className="text-base"
                />
              ) : (
                <p className="text-sm font-black">{msg.hr}</p>
              )}

              {msg.it && (
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  🇮🇹 {msg.it}
                </p>
              )}

              {msg.coach && (
                <div className="pt-1.5 border-t border-slate-200/80 dark:border-slate-700/80">
                  <button
                    onClick={() => {
                      playPopSound();
                      setOpenFeedbackIdx((prev) => ({ ...prev, [idx]: !prev[idx] }));
                    }}
                    className="w-full flex items-center justify-between text-xs font-black text-[#8638BD] dark:text-[#CE82FF]"
                  >
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Correzioni & Upgrade Local
                    </span>
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {isOpen && (
                    <div className="mt-2.5 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/90 space-y-2 text-xs">
                      {msg.coach.localUpgradeHr && (
                        <div>
                          <span className="text-[10px] font-black uppercase text-[#00A896] block">
                            Come lo direbbe un vero local:
                          </span>
                          <p className="font-black text-sm mt-0.5">"{msg.coach.localUpgradeHr}"</p>
                          {msg.coach.localUpgradeIt && (
                            <p className="text-slate-500 font-bold">{msg.coach.localUpgradeIt}</p>
                          )}
                        </div>
                      )}
                      {msg.coach.corrections?.slice(0, 2).map((c, i) => (
                        <p key={i} className="font-bold">
                          • {c}
                        </p>
                      ))}
                      {msg.coach.regionalTip && (
                        <div className="flex items-start gap-1.5 text-[#8638BD] dark:text-[#CE82FF] font-bold">
                          <Globe2 className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{msg.coach.regionalTip}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Speak OR Write Input Controls */}
      <div className="space-y-2 pt-1">
        {liveTranscript && (
          <div className="p-2.5 rounded-2xl bg-[#FFC800]/20 text-xs font-black text-center">
            🎙️ "{liveTranscript}"
          </div>
        )}

        <button
          onClick={toggleMic}
          disabled={loadingAI}
          className={`w-full py-3.5 ${
            listening ? 'btn-flame animate-pulse' : 'btn-green'
          }`}
        >
          <Mic className="w-5 h-5" />
          <span>{listening ? 'Parla in Croato...' : 'Parla al Microfono'}</span>
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (typedInput.trim()) handleUserTurn(typedInput);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            placeholder="Oppure scrivi qui la tua frase in croato..."
            className="duo-input py-2.5 text-xs flex-1"
          />
          <button
            type="submit"
            disabled={!typedInput.trim() || loadingAI}
            className="btn-sky px-4 text-xs disabled:opacity-40"
          >
            Invia
          </button>
        </form>

        {/* Wrapped Quick Starters (Zero Horizontal Overflow!) */}
        <div className="flex flex-wrap gap-1.5">
          {(persona.starters || []).map((st, i) => (
            <button
              key={i}
              disabled={loadingAI}
              onClick={() => handleUserTurn(st)}
              className="text-left px-3 py-1.5 rounded-2xl bg-white dark:bg-[#16213E] border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300"
            >
              💬 {st}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
