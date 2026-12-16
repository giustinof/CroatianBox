'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Headphones,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Repeat,
  RotateCcw,
  RotateCw,
  ThumbsUp,
  ThumbsDown,
  Bookmark,
  BookmarkPlus,
  Check,
  Sparkles,
  Shuffle,
  Volume2,
  CheckCircle2,
  Music,
  Radio,
} from 'lucide-react';
import { db, addWordToVault, bulkAddToVault, recordActivity } from '@/lib/db';
import {
  PODCAST_MACRO_CATEGORIES,
  PODCAST_TOPIC_POOL,
  SEEDED_PODCAST_EPISODES,
  ratePodcastEpisode,
  getRecommendedTopics,
  buildTasteDirective,
} from '@/lib/podcastData';
import {
  compilePodcastCues,
  findCueIndexMinusSeconds,
  findCueIndexPlusSeconds,
  playSingleCue,
  startScreenOffKeepAlive,
  syncLockscreenMediaSession,
  pausePodcastAudioKeepSession,
  haltAllPodcastAudio,
} from '@/lib/podcastAudioEngine';
import { addNativeMediaControlListener } from '@/lib/nativeBridge';
import { callCachedAI } from '@/lib/aiClient';
import { speakText } from '@/lib/speech';
import {
  playCorrectSound,
  playErrorSound,
  playPopSound,
  playStreakFanfare,
} from '@/lib/soundEffects';
import { InteractiveSentence } from '@/components/WordInspector';
import DubroMascot from '@/components/DubroMascot';

const DURATIONS = [2, 4, 6, 8, 10];
const LEVELS = [
  { id: 'A0', label: 'Zero (A0)' },
  { id: 'A1', label: 'Facile (A1)' },
  { id: 'A2', label: 'Medio (A2/B1)' },
  { id: 'B2', label: 'Nativo (B2)' },
];

export default function PodcastStudioPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const episodesRaw =
    useLiveQuery(() => (db ? db.podcasts.orderBy('createdAt').reverse().toArray() : []), []) || [];
  const tasteProfile = useLiveQuery(() => (db ? db.podcast_taste.get('main') : null), []);

  const episodes = episodesRaw.length ? episodesRaw : SEEDED_PODCAST_EPISODES;

  // Top Tab: 'player' | 'generator' | 'library'
  const [viewTab, setViewTab] = useState('player');

  // Generator controls
  const [durationMins, setDurationMins] = useState(4);
  const [level, setLevel] = useState('A1');
  const [selectedMacro, setSelectedMacro] = useState('all');
  const [customTopic, setCustomTopic] = useState('');
  const [feedSeed, setFeedSeed] = useState(0);
  const [generating, setGenerating] = useState(false);

  // Active episode & audio playback state
  const [activeEpId, setActiveEpId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [cueIndex, setCueIndex] = useState(0);
  const [loopMode, setLoopMode] = useState('off'); // 'off' | 'episode' | 'block'
  const [includeCoachAudio, setIncludeCoachAudio] = useState(true);

  // Quiz & Vault Sync state
  const [quizAnswers, setQuizAnswers] = useState({});
  const [savedVaultMap, setSavedVaultMap] = useState({});
  const [bulkSavedDone, setBulkSavedDone] = useState(false);

  const playTokenRef = useRef(0);

  const activeEpisode = useMemo(() => {
    if (activeEpId) {
      const found = episodes.find((e) => e.id === activeEpId);
      if (found) return found;
    }
    return episodes[0] || SEEDED_PODCAST_EPISODES[0];
  }, [episodes, activeEpId]);

  const { cues, totalSec } = useMemo(
    () =>
      compilePodcastCues(activeEpisode, {
        includeCoach: includeCoachAudio,
        repeatHrAfterIt: true,
      }),
    [activeEpisode, includeCoachAudio]
  );

  const currentCue = cues[cueIndex] || cues[0] || null;

  // Recommended "Per Te" topics powered by Like/Dislike Taste Algorithm
  const recommendedTopics = useMemo(() => {
    const base = getRecommendedTopics(tasteProfile, 12);
    if (selectedMacro === 'all') return base.slice(0, 5);
    return PODCAST_TOPIC_POOL.filter((t) => t.macro === selectedMacro).slice(0, 6);
  }, [tasteProfile, selectedMacro, feedSeed]);

  useEffect(() => {
    return () => {
      playTokenRef.current += 1;
      haltAllPodcastAudio();
    };
  }, []);

  // Reset quiz & vault states when switching episodes
  useEffect(() => {
    setQuizAnswers({});
    setSavedVaultMap({});
    setBulkSavedDone(false);
    setCueIndex(0);
  }, [activeEpisode?.id]);

  // Core Continuous Playback Runner (Screen-Off Safe!)
  const startPlaybackFrom = async (startIdx) => {
    if (!cues.length) return;
    const myToken = ++playTokenRef.current;
    setIsPlaying(true);
    startScreenOffKeepAlive();

    let idx = Math.max(0, Math.min(cues.length - 1, startIdx));

    while (playTokenRef.current === myToken) {
      const cue = cues[idx];
      if (!cue) break;
      setCueIndex(idx);

      syncLockscreenMediaSession({
        episode: activeEpisode,
        currentCue: cue,
        isPlaying: true,
        elapsedSec: cue.startSec,
        totalSec,
        onPlay: () => startPlaybackFrom(idx),
        onPause: () => pausePlayback(),
        onRewind10s: () => rewind10Seconds(idx),
        onForward10s: () => forward10Seconds(idx),
        onPrevEpisode: () => skipEpisode(-1),
        onNextEpisode: () => skipEpisode(1),
      });

      await playSingleCue(cue, profile?.speechRate || 0.95);
      if (playTokenRef.current !== myToken) break;

      // Short natural breath pause between cues
      await new Promise((r) => setTimeout(r, cue.pauseAfterMs || 450));
      if (playTokenRef.current !== myToken) break;

      // Next cue logic respecting Loop Mode ('off' | 'episode' | 'block')
      if (loopMode === 'block') {
        const currentBlock = cue.blockIndex;
        const nextCue = cues[idx + 1];
        if (!nextCue || nextCue.blockIndex !== currentBlock) {
          idx = cues.findIndex((c) => c.blockIndex === currentBlock);
          continue;
        }
      }

      if (idx + 1 < cues.length) {
        idx += 1;
      } else if (loopMode === 'episode') {
        idx = 0;
      } else {
        // Episode completed!
        await recordActivity({
          xp: (activeEpisode?.durationMins || 4) * 12,
          gems: 10,
          readingMins: activeEpisode?.durationMins || 4,
        });
        playStreakFanfare();
        break;
      }
    }

    if (playTokenRef.current === myToken) {
      setIsPlaying(false);
      haltAllPodcastAudio();
    }
  };

  const pausePlayback = (keepCardOnLockscreen = true) => {
    playTokenRef.current += 1;
    setIsPlaying(false);
    if (keepCardOnLockscreen) {
      pausePodcastAudioKeepSession({
        episode: activeEpisode,
        currentCue,
        elapsedSec: currentCue?.startSec || 0,
        totalSec,
      });
    } else {
      haltAllPodcastAudio();
    }
  };

  // Listen for hardware taps from Xiaomi 17T Pro Dynamic Island & Lockscreen Spotify Card!
  const controlStateRef = useRef({ cueIndex: 0, cues: [], isPlaying: false });
  useEffect(() => {
    controlStateRef.current = { cueIndex, cues, isPlaying };
  }, [cueIndex, cues, isPlaying]);

  useEffect(() => {
    let subHandle = null;
    addNativeMediaControlListener((evt) => {
      const act = evt?.action;
      const st = controlStateRef.current;
      if (act === 'play') {
        startPlaybackFrom(st.cueIndex);
      } else if (act === 'pause') {
        pausePlayback(true);
      } else if (act === 'rewind10') {
        rewind10Seconds(st.cueIndex);
      } else if (act === 'forward10' || act === 'next') {
        forward10Seconds(st.cueIndex);
      } else if (act === 'seek' && typeof evt?.seekPosMs === 'number' && evt.seekPosMs >= 0) {
        const targetSec = evt.seekPosMs / 1000;
        const foundIdx = st.cues.findIndex((c) => c.startSec >= targetSec);
        const newIdx = foundIdx >= 0 ? foundIdx : Math.max(0, st.cues.length - 1);
        setCueIndex(newIdx);
        if (st.isPlaying) {
          startPlaybackFrom(newIdx);
        }
      } else if (act === 'stop') {
        pausePlayback(false);
      }
    }).then((h) => {
      subHandle = h;
    });

    return () => {
      if (subHandle && typeof subHandle.remove === 'function') {
        subHandle.remove();
      }
    };
  }, [activeEpisode?.id]);

  const rewind10Seconds = (fromIdx = cueIndex) => {
    playPopSound();
    const target = findCueIndexMinusSeconds(cues, fromIdx, 10);
    setCueIndex(target);
    if (isPlaying) {
      startPlaybackFrom(target);
    }
  };

  const forward10Seconds = (fromIdx = cueIndex) => {
    playPopSound();
    const target = findCueIndexPlusSeconds(cues, fromIdx, 10);
    setCueIndex(target);
    if (isPlaying) {
      startPlaybackFrom(target);
    }
  };

  const skipEpisode = (delta) => {
    playPopSound();
    pausePlayback();
    const currentPos = episodes.findIndex((e) => e.id === activeEpisode?.id);
    const nextPos = (Math.max(0, currentPos) + delta + episodes.length) % episodes.length;
    const nextEp = episodes[nextPos];
    if (nextEp) {
      setActiveEpId(nextEp.id);
    }
  };

  const cycleLoopMode = () => {
    playPopSound();
    setLoopMode((prev) =>
      prev === 'off' ? 'episode' : prev === 'episode' ? 'block' : 'off'
    );
  };

  const toggleSaveEpisode = async () => {
    if (!db || !activeEpisode) return;
    playPopSound();
    const nextSaved = !activeEpisode.saved;
    await db.podcasts.put({ ...activeEpisode, saved: nextSaved });
    if (nextSaved) playCorrectSound();
  };

  const handleLikeDislike = async (ratingVal) => {
    if (!activeEpisode) return;
    playPopSound();
    const newRating = activeEpisode.rating === ratingVal ? 0 : ratingVal;
    await ratePodcastEpisode(activeEpisode, newRating);
    if (ratingVal === 1) playCorrectSound();
  };

  // Generate New AI Podcast Episode (from Topic Pool, Random, BCS News, or Custom Prompt)
  const generateNewPodcast = async ({
    topicTitle,
    macroCategory = 'attualita_bcs',
    region = 'BCS',
  }) => {
    pausePlayback();
    setGenerating(true);
    playPopSound();

    const tasteDirective = buildTasteDirective(tasteProfile);
    const ep = await callCachedAI(
      '/api/ai/podcast',
      {
        topicTitle,
        macroCategory,
        region,
        level,
        durationMins,
        tasteDirective,
      },
      { useCache: false }
    );

    setGenerating(false);

    if (ep && ep.blocks) {
      const toStore = {
        ...ep,
        id: ep.id || `pod-${Date.now()}`,
        durationMins,
        level,
        macroCategory,
        saved: true,
        rating: 0,
        createdAt: new Date().toISOString(),
      };
      if (db) {
        await db.podcasts.put(toStore);
      }
      setActiveEpId(toStore.id);
      setViewTab('player');
      playCorrectSound();
    }
  };

  const handleRandomGenerate = () => {
    const pool =
      selectedMacro === 'all'
        ? PODCAST_TOPIC_POOL
        : PODCAST_TOPIC_POOL.filter((t) => t.macro === selectedMacro);
    const pick = pool[Math.floor(Math.random() * pool.length)] || PODCAST_TOPIC_POOL[0];
    generateNewPodcast({
      topicTitle: pick.title,
      macroCategory: pick.macro,
      region: pick.region,
    });
  };

  const handleSaveAllVaultWords = async () => {
    if (!activeEpisode?.vaultWords?.length) return;
    await bulkAddToVault(
      activeEpisode.vaultWords.map((w) => ({
        ...w,
        category: 'Podcast AI',
        example: activeEpisode.title,
      }))
    );
    playStreakFanfare();
    setBulkSavedDone(true);
  };

  const elapsedSec = currentCue?.startSec || 0;
  const progressPct = Math.min(100, Math.round((elapsedSec / Math.max(1, totalSec)) * 100));

  const formatMMSS = (sec) => {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  };

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Top Immersion Cluster Switcher */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          onClick={() => {
            playPopSound();
            setViewTab('player');
          }}
          className={`py-2.5 px-2 rounded-2xl text-xs font-black border-2 border-b-4 transition-all truncate ${
            viewTab === 'player'
              ? 'bg-[#00C4B4] text-white border-[#028090]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          🎧 Player
        </button>
        <button
          onClick={() => {
            playPopSound();
            setViewTab('generator');
          }}
          className={`py-2.5 px-2 rounded-2xl text-xs font-black border-2 border-b-4 transition-all truncate ${
            viewTab === 'generator'
              ? 'bg-[#FFC800] text-[#1E293B] border-[#CC9200]'
              : 'bg-white dark:bg-[#16213E] border-slate-200 dark:border-slate-700'
          }`}
        >
          ✨ Crea AI
        </button>
        <Link
          href="/music"
          onClick={() => playPopSound()}
          className="py-2.5 px-2 rounded-2xl text-xs font-black border-2 border-b-4 bg-[#CE82FF]/15 text-[#8638BD] dark:text-[#CE82FF] border-[#CE82FF]/50 flex items-center justify-center gap-1 truncate"
        >
          <Music className="w-3.5 h-3.5 shrink-0" /> Musica BCS
        </Link>
      </div>

      {/* ================= TAB 2: AI PODCAST GENERATOR & PERSONALIZED FEED ================= */}
      {viewTab === 'generator' && (
        <div className="space-y-4">
          <div className="card-surface p-4 space-y-3.5 border-2 border-[#FFC800]">
            <div className="flex items-center gap-3">
              <DubroMascot mood={generating ? 'excited' : 'sunglasses'} size={68} />
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FFC800]/25 text-[#B45309] dark:text-[#FFC800]">
                  Generatore Podcast Full-Immersion
                </span>
                <h1 className="text-base font-black mt-0.5">
                  Crea il Tuo Podcast Croato + Italiano
                </h1>
                <p className="text-[11px] font-bold text-slate-500">
                  Ogni frase in HR e IT + spiegazione grammaticale parola per parola + quiz finale!
                </p>
              </div>
            </div>

            {/* 1. Choose Duration (2 to 10 mins) */}
            <div>
              <span className="text-[11px] font-black uppercase text-slate-400 block mb-1.5">
                1. Lunghezza Episodio (2 – 10 Minuti):
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    onClick={() => {
                      playPopSound();
                      setDurationMins(mins);
                    }}
                    className={`py-2 rounded-xl text-xs font-black border-2 border-b-4 ${
                      durationMins === mins
                        ? 'bg-[#00C4B4] text-white border-[#028090]'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Choose Difficulty Level */}
            <div>
              <span className="text-[11px] font-black uppercase text-slate-400 block mb-1.5">
                2. Difficoltà Linguaggio:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {LEVELS.map((lv) => (
                  <button
                    key={lv.id}
                    onClick={() => {
                      playPopSound();
                      setLevel(lv.id);
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-black border-2 border-b-4 ${
                      level === lv.id
                        ? 'bg-[#58CC02] text-white border-[#3B8C00]'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lv.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Custom User Macrotheme / Topic Input */}
            <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-slate-700">
              <span className="text-[11px] font-black uppercase text-slate-400 block">
                3A. Scrivi Tu un Tema o Macrotema Qualsiasi:
              </span>
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Es: Attualità politica ed economica tra Croazia e Serbia, oppure Estate a Hvar..."
                className="duo-input text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={!customTopic.trim() || generating}
                  onClick={() =>
                    generateNewPodcast({
                      topicTitle: customTopic.trim(),
                      macroCategory: 'custom_user',
                      region: 'BCS',
                    })
                  }
                  className="btn-green text-xs disabled:opacity-40"
                >
                  <Sparkles className="w-4 h-4" />
                  {generating ? 'Creazione...' : 'Genera Tema Tuo'}
                </button>
                <button
                  disabled={generating}
                  onClick={handleRandomGenerate}
                  className="btn-gold text-xs"
                >
                  <Shuffle className="w-4 h-4" />
                  {generating ? 'Attendi...' : 'Random dal Pool!'}
                </button>
              </div>
            </div>
          </div>

          {/* 3B. Personalized AI Taste Feed ("Per Te") */}
          <div className="card-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase text-[#00A896] block">
                  Algoritmo Affinato dai tuoi Like 👍 / Dislike 👎
                </span>
                <h2 className="text-sm font-black">Feed Consigliato "Per Te"</h2>
              </div>
              <button
                onClick={() => {
                  playPopSound();
                  setFeedSeed((s) => s + 1);
                }}
                className="btn-neutral min-h-[36px] py-1.5 px-2.5 text-[11px]"
              >
                <Shuffle className="w-3.5 h-3.5" /> Rinnova
              </button>
            </div>

            {/* Macro-Category Filter Chips (Wrapped, zero horizontal overflow) */}
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setSelectedMacro('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                  selectedMacro === 'all'
                    ? 'bg-[#0F172A] text-white dark:bg-white dark:text-[#0F172A]'
                    : 'bg-slate-200/70 dark:bg-slate-800'
                }`}
              >
                🎯 Per Te
              </button>
              {PODCAST_MACRO_CATEGORIES.map((mc) => (
                <button
                  key={mc.id}
                  onClick={() => setSelectedMacro(mc.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                    selectedMacro === mc.id
                      ? 'bg-[#00C4B4] text-white'
                      : 'bg-slate-200/70 dark:bg-slate-800'
                  }`}
                >
                  {mc.emoji} {mc.label.replace(/^[^\s]+\s/, '')}
                </button>
              ))}
            </div>

            {/* Topic Cards */}
            <div className="space-y-2">
              {recommendedTopics.map((tp) => (
                <button
                  key={tp.id}
                  disabled={generating}
                  onClick={() =>
                    generateNewPodcast({
                      topicTitle: tp.title,
                      macroCategory: tp.macro,
                      region: tp.region,
                    })
                  }
                  className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-[#00C4B4]/10 border-2 border-slate-200 dark:border-slate-700 transition-all flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#1CB0F6]/15 text-[#1180B5] dark:text-[#38BDF8] text-[10px] font-black mb-1">
                      {tp.region} · {durationMins} min · {level}
                    </span>
                    <p className="text-xs font-black leading-snug">{tp.title}</p>
                  </div>
                  <Play className="w-5 h-5 text-[#00C4B4] shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Saved & Recent Episodes Archive */}
          <div className="card-surface p-4 space-y-2.5">
            <h3 className="text-xs font-black uppercase text-slate-400">
              I Tuoi Episodi Salvati & Recenti ({episodes.length})
            </h3>
            <div className="space-y-2">
              {episodes.map((ep) => (
                <button
                  key={ep.id}
                  onClick={() => {
                    playPopSound();
                    pausePlayback();
                    setActiveEpId(ep.id);
                    setViewTab('player');
                  }}
                  className={`w-full text-left p-3 rounded-2xl border-2 flex items-center justify-between gap-2 ${
                    activeEpisode?.id === ep.id
                      ? 'bg-[#00C4B4]/15 border-[#00C4B4]'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-black text-[#00A896] block">
                      {ep.level} · {ep.durationMins} min · {ep.region || 'BCS'}
                      {ep.saved ? ' · ★ Salvato' : ''}
                    </span>
                    <span className="text-xs font-black block truncate">{ep.title}</span>
                  </div>
                  <Radio className="w-4 h-4 text-[#00C4B4] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 1: SCREEN-OFF PODCAST PLAYER, TRANSCRIPT, QUIZ & VAULT ================= */}
      {viewTab === 'player' && activeEpisode && (
        <div className="space-y-4">
          {/* Dark Screen-Off Friendly Media Deck */}
          <div className="p-5 rounded-3xl bg-gradient-to-b from-[#0B132B] to-[#16213E] text-white border-2 border-[#00C4B4] shadow-xl space-y-4">
            {/* Episode Top Meta + Save + Like/Dislike */}
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#00C4B4]/25 text-[#00C4B4] text-[10px] font-black uppercase">
                {activeEpisode.region || 'BCS'} · {activeEpisode.level} · ~{activeEpisode.durationMins}m
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleLikeDislike(1)}
                  className={`p-2 rounded-xl transition-all ${
                    activeEpisode.rating === 1
                      ? 'bg-[#58CC02] text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                  title="Mi piace! Più podcast su questi temi"
                >
                  <ThumbsUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleLikeDislike(-1)}
                  className={`p-2 rounded-xl transition-all ${
                    activeEpisode.rating === -1
                      ? 'bg-[#FF5A36] text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                  title="Non mi interessa: meno temi così"
                >
                  <ThumbsDown className="w-4 h-4" />
                </button>
                <button
                  onClick={toggleSaveEpisode}
                  className={`p-2 rounded-xl transition-all ${
                    activeEpisode.saved
                      ? 'bg-[#FFC800] text-[#0F172A]'
                      : 'bg-white/10 text-slate-300'
                  }`}
                  title="Salva episodio offline"
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>
              </div>
            </div>

            {/* Title & Live Speaking Subtitles */}
            <div className="flex items-center gap-3">
              <DubroMascot
                mood={
                  !isPlaying
                    ? 'happy'
                    : currentCue?.kind === 'coach'
                    ? 'thinking'
                    : 'sunglasses'
                }
                size={74}
              />
              <div className="min-w-0 flex-1">
                <h1 className="text-base font-black leading-snug line-clamp-2">
                  {activeEpisode.title}
                </h1>
                <span className="text-[11px] font-bold text-[#FFC800] block mt-0.5">
                  {isPlaying
                    ? '🔒 Audio attivo anche a schermo spento / Lockscreen'
                    : 'Pronto (Tocca Play o genera un nuovo tema)'}
                </span>
              </div>
            </div>

            {/* Current Active Phrase Box */}
            {currentCue && (
              <div
                className={`p-3.5 rounded-2xl border ${
                  currentCue.kind === 'coach'
                    ? 'bg-[#FFC800]/15 border-[#FFC800]/50'
                    : 'bg-white/10 border-white/15'
                }`}
              >
                <span className="text-[10px] font-black uppercase tracking-wider text-[#00C4B4] block mb-1">
                  {currentCue.kind === 'coach'
                    ? '🦅 SPIEGAZIONE GRAMMATICALE PAROLA PER PAROLA'
                    : currentCue.kind === 'it'
                    ? '🇮🇹 TRADUZIONE ITALIANA'
                    : '🇭🇷 FRASE CROATA'}
                </span>
                <p className="text-sm font-black leading-relaxed">{currentCue.displayText}</p>
                {currentCue.subText && currentCue.kind !== 'coach' && (
                  <p className="text-xs font-bold text-slate-300 mt-1">{currentCue.subText}</p>
                )}
              </div>
            )}

            {/* Timeline Progress Bar */}
            <div className="space-y-1">
              <div className="h-2.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#00C4B4] to-[#58CC02] rounded-full transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>{formatMMSS(elapsedSec)}</span>
                <span>
                  Segmento {cueIndex + 1}/{cues.length}
                </span>
                <span>{formatMMSS(totalSec)}</span>
              </div>
            </div>

            {/* Full Transport Controls: Prev Ep, -10s, Play/Pause, +10s, Next Ep */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                onClick={() => skipEpisode(-1)}
                className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95"
                title="Episodio precedente"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              <button
                onClick={() => rewind10Seconds(cueIndex)}
                className="px-3 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center gap-1 font-black text-xs"
                title="Torna indietro di 10 secondi"
              >
                <RotateCcw className="w-4 h-4 text-[#FFC800]" /> -10s
              </button>

              {isPlaying ? (
                <button
                  onClick={pausePlayback}
                  className="w-16 h-16 rounded-full bg-[#FF5A36] border-b-4 border-[#C93B1B] flex items-center justify-center shadow-lg active:translate-y-[2px] shrink-0"
                  aria-label="Pausa"
                >
                  <Pause className="w-7 h-7 fill-current" />
                </button>
              ) : (
                <button
                  onClick={() => startPlaybackFrom(cueIndex)}
                  className="w-16 h-16 rounded-full bg-[#58CC02] border-b-4 border-[#3B8C00] flex items-center justify-center shadow-lg active:translate-y-[2px] shrink-0"
                  aria-label="Play"
                >
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </button>
              )}

              <button
                onClick={() => forward10Seconds(cueIndex)}
                className="px-3 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center gap-1 font-black text-xs"
                title="Avanti di 10 secondi"
              >
                +10s <RotateCw className="w-4 h-4 text-[#00C4B4]" />
              </button>

              <button
                onClick={() => skipEpisode(1)}
                className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95"
                title="Prossimo episodio"
              >
                <SkipForward className="w-5 h-5" />
              </button>
            </div>

            {/* Secondary Toggles: Loop Mode + Coach Breakdown Audio Toggle */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={cycleLoopMode}
                className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 ${
                  loopMode !== 'off'
                    ? 'bg-[#FFC800] text-[#0F172A]'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                {loopMode === 'off'
                  ? 'Loop: OFF'
                  : loopMode === 'episode'
                  ? 'Loop: Episodio'
                  : 'Loop: Blocco'}
              </button>

              <button
                onClick={() => {
                  playPopSound();
                  pausePlayback();
                  setIncludeCoachAudio(!includeCoachAudio);
                }}
                className={`py-2 px-3 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 ${
                  includeCoachAudio
                    ? 'bg-[#00C4B4]/30 text-[#00C4B4] border border-[#00C4B4]/50'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                🦅 Pause Coach: {includeCoachAudio ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Interactive Block-by-Block Bilingual Transcript & Word-by-Word Grammar Coach */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">
                📜 Trascrizione Interattiva & Spiegazioni
              </h2>
              <button
                onClick={() => setViewTab('generator')}
                className="text-xs font-black text-[#00A896]"
              >
                + Nuovo Episodio AI →
              </button>
            </div>

            {(activeEpisode.blocks || []).map((block, bIdx) => {
              const isBlockActive = currentCue?.blockIndex === bIdx;
              return (
                <div
                  key={bIdx}
                  className={`card-surface p-4 space-y-3 transition-all ${
                    isBlockActive ? 'border-2 border-[#00C4B4]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#00C4B4]/15 text-[#00A896]">
                      Blocco {bIdx + 1}
                    </span>
                    <button
                      onClick={() => {
                        const targetIdx = cues.findIndex((c) => c.blockIndex === bIdx);
                        if (targetIdx >= 0) startPlaybackFrom(targetIdx);
                      }}
                      className="text-xs font-black text-[#00A896] flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Riascolta Blocco
                    </button>
                  </div>

                  {/* Bilingual Sentences */}
                  <div className="space-y-2.5">
                    {(block.sentences || []).map((sent, sIdx) => (
                      <div
                        key={sIdx}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <InteractiveSentence
                            hrText={sent.hr}
                            itText={sent.it}
                            className="text-sm flex-1"
                          />
                          <button
                            onClick={() => speakText(sent.hr, { lang: 'hr-HR', rate: 0.88 })}
                            className="p-1.5 rounded-xl bg-[#00C4B4] text-white shrink-0"
                            title="Riascolta frase"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs font-bold text-slate-500">🇮🇹 {sent.it}</p>
                      </div>
                    ))}
                  </div>

                  {/* Periodic Word-by-Word & Grammar Rule Explanation */}
                  {block.coachExplanationIt && (
                    <div className="p-3.5 rounded-2xl bg-[#FFC800]/15 border-2 border-[#FFC800]/45 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-[#B45309] dark:text-[#FFC800]">
                          🦅 Spiegazione Parola per Parola & Regole Grammaticali
                        </span>
                        <button
                          onClick={() =>
                            speakText(block.coachExplanationIt, { lang: 'it-IT', rate: 1.03 })
                          }
                          className="p-1.5 rounded-lg bg-[#FFC800] text-[#1E293B]"
                          title="Ascolta spiegazione"
                        >
                          <Headphones className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs font-bold leading-relaxed">
                        {block.coachExplanationIt}
                      </p>

                      {block.focusTerms?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {block.focusTerms.map((ft, k) => (
                            <span
                              key={k}
                              className="px-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-black"
                            >
                              <span className="text-[#00A896]">{ft.hr}</span> = {ft.it} (
                              <span className="text-[#8638BD] dark:text-[#CE82FF]">
                                {ft.grammarTag}
                              </span>
                              )
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Post-Podcast Bilingual Comprehension Quiz (HR + IT, True/False & Multiple Choice) */}
          {activeEpisode.quiz?.length > 0 && (
            <section className="card-surface p-4 space-y-3.5 border-2 border-[#1CB0F6]">
              <div>
                <span className="text-[10px] font-black uppercase text-[#1CB0F6]">
                  Verifica Comprensione Post-Podcast (HR + IT)
                </span>
                <h2 className="text-base font-black">Hai capito tutto l’episodio?</h2>
              </div>

              <div className="space-y-3">
                {activeEpisode.quiz.map((q, qIdx) => {
                  const picked = quizAnswers[qIdx];
                  const answered = picked !== undefined;

                  return (
                    <div
                      key={qIdx}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-black text-[#0F172A] dark:text-white">
                            🇭🇷 {q.questionHr}
                          </p>
                          <p className="text-xs font-bold text-slate-500 mt-0.5">
                            🇮🇹 {q.questionIt}
                          </p>
                        </div>
                        <button
                          onClick={() => speakText(q.questionHr, { lang: 'hr-HR', rate: 0.92 })}
                          className="p-2 rounded-xl bg-[#1CB0F6] text-white shrink-0"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {(q.options || []).map((opt, oIdx) => {
                          const isRight = answered && oIdx === q.correctIndex;
                          const isWrong = answered && picked === oIdx && oIdx !== q.correctIndex;
                          return (
                            <button
                              key={oIdx}
                              disabled={answered}
                              onClick={async () => {
                                setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }));
                                if (oIdx === q.correctIndex) {
                                  playCorrectSound();
                                  await recordActivity({ xp: 15, gems: 3 });
                                } else {
                                  playErrorSound();
                                }
                              }}
                              className={`w-full text-left p-2.5 rounded-xl border-2 text-xs font-black transition-all ${
                                isRight
                                  ? 'bg-[#58CC02]/20 border-[#58CC02]'
                                  : isWrong
                                  ? 'bg-[#FF5A36]/20 border-[#FF5A36]'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {answered && q.explanationIt && (
                        <p className="text-xs font-bold text-[#00A896] pt-1">
                          💡 {q.explanationIt}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Extract New Vocabulary & Grammar Forms directly into Vault SRS */}
          {activeEpisode.vaultWords?.length > 0 && (
            <section className="card-surface p-4 space-y-3 border-2 border-[#58CC02]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-[#58CC02]">
                    Riutilizza & Rileggi nel Vault SM-2
                  </span>
                  <h3 className="text-sm font-black">
                    Parole & Forme Grammaticali dell’Episodio
                  </h3>
                </div>
                <button
                  onClick={handleSaveAllVaultWords}
                  disabled={bulkSavedDone}
                  className="btn-green min-h-[38px] py-1.5 px-3 text-xs"
                >
                  {bulkSavedDone ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> Salvate!
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4" /> Salva Tutte
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2">
                {activeEpisode.vaultWords.map((vw, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-black text-[#8638BD] dark:text-[#CE82FF] block">
                        {vw.grammarTag}
                      </span>
                      <span className="text-xs font-black block truncate">{vw.hr}</span>
                      <span className="text-[11px] font-bold text-slate-500 block truncate">
                        🇮🇹 {vw.it}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => speakText(vw.hr, { lang: 'hr-HR', rate: 0.9 })}
                        className="p-2 rounded-xl bg-[#00C4B4] text-white"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          await addWordToVault({
                            ...vw,
                            category: 'Podcast AI',
                            example: activeEpisode.title,
                          });
                          playCorrectSound();
                          setSavedVaultMap((prev) => ({ ...prev, [vw.hr]: true }));
                        }}
                        className="p-2 rounded-xl bg-white dark:bg-slate-700 text-[#58CC02] border border-slate-200 dark:border-slate-600"
                      >
                        {savedVaultMap[vw.hr] || bulkSavedDone ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <BookmarkPlus className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
