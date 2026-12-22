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
  AlertTriangle,
  Terminal,
  KeyRound,
  Mic2,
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
import {
  produceAiPodcastEpisode,
  resolveEffectiveClientApiKey,
  testGeminiConnection,
} from '@/lib/aiClient';
import {
  getCachedPodcastAudio,
  synthesizeEpisodeStudioAudio,
} from '@/lib/aiVoicePodcast';
import { addNativeMediaControlListener } from '@/lib/nativeBridge';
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
  { id: 'A1', label: 'Esame A1' },
  { id: 'A2', label: 'Medio (A2/B1)' },
  { id: 'B2', label: 'Nativo (B2/C1)' },
];

export default function PodcastStudioPage() {
  const profile = useLiveQuery(() => (db ? db.profile.get('main') : null), []);
  const episodesRaw =
    useLiveQuery(() => (db ? db.podcasts.orderBy('createdAt').reverse().toArray() : []), []) || [];
  const tasteProfile = useLiveQuery(() => (db ? db.podcast_taste.get('main') : null), []);

  const episodes = episodesRaw.length ? episodesRaw : SEEDED_PODCAST_EPISODES;

  const [viewTab, setViewTab] = useState('player'); // 'player' | 'generator'

  // Generator controls + Live Production Console & Diagnostic Logger
  const [durationMins, setDurationMins] = useState(4);
  const [level, setLevel] = useState('A1');
  const [selectedMacro, setSelectedMacro] = useState('all');
  const [customTopic, setCustomTopic] = useState('');
  const [synthesizeAiVoice, setSynthesizeAiVoice] = useState(true);
  const [feedSeed, setFeedSeed] = useState(0);

  // Live Production Status, Progress, Logs & Error Diagnostics
  const [generating, setGenerating] = useState(false);
  const [prodPct, setProdPct] = useState(0);
  const [prodStage, setProdStage] = useState('');
  const [prodElapsedSec, setProdElapsedSec] = useState(0);
  const [prodLogs, setProdLogs] = useState([]);
  const [prodError, setProdError] = useState(null);
  const [inlineKeyInput, setInlineKeyInput] = useState('');
  const [testingConn, setTestingConn] = useState(false);

  // Active Episode & Real AI Studio WAV Audio Player
  const [activeEpId, setActiveEpId] = useState(null);
  const [studioAudioUrl, setStudioAudioUrl] = useState(null);
  const [studioMeta, setStudioMeta] = useState(null); // { totalDurationSec, blockRanges }
  const [synthesizingVoiceOnly, setSynthesizingVoiceOnly] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);

  // Playback state (supports both Real AI Studio WAV <audio> and fallback TTS cues)
  const [isPlaying, setIsPlaying] = useState(false);
  const [studioCurrentSec, setStudioCurrentSec] = useState(0);
  const [studioDurationSec, setStudioDurationSec] = useState(0);
  const [cueIndex, setCueIndex] = useState(0);
  const [loopMode, setLoopMode] = useState('off'); // 'off' | 'episode' | 'block'
  const [includeCoachAudio, setIncludeCoachAudio] = useState(true);

  // Quiz & Vault Sync
  const [quizAnswers, setQuizAnswers] = useState({});
  const [savedVaultMap, setSavedVaultMap] = useState({});
  const [bulkSavedDone, setBulkSavedDone] = useState(false);

  const studioAudioRef = useRef(null);
  const playTokenRef = useRef(0);

  const activeEpisode = useMemo(() => {
    if (activeEpId) {
      const found = episodes.find((e) => e.id === activeEpId);
      if (found) return found;
    }
    return episodes[0] || SEEDED_PODCAST_EPISODES[0];
  }, [episodes, activeEpId]);

  // Load cached AI Studio WAV Blob from IndexedDB whenever activeEpisode changes
  useEffect(() => {
    let revokedUrl = null;
    let cancelled = false;

    setQuizAnswers({});
    setSavedVaultMap({});
    setBulkSavedDone(false);
    setCueIndex(0);
    setStudioCurrentSec(0);

    if (activeEpisode?.id) {
      getCachedPodcastAudio(activeEpisode.id).then((rec) => {
        if (cancelled) return;
        if (rec?.wavBlob) {
          const url = URL.createObjectURL(rec.wavBlob);
          revokedUrl = url;
          setStudioAudioUrl(url);
          setStudioMeta({
            totalDurationSec: rec.totalDurationSec || 120,
            blockRanges: rec.blockRanges || [],
          });
          setStudioDurationSec(rec.totalDurationSec || 120);
        } else {
          setStudioAudioUrl(null);
          setStudioMeta(null);
          setStudioDurationSec(0);
        }
      });
    }

    return () => {
      cancelled = true;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [activeEpisode?.id]);

  // Live timer while generating a podcast
  useEffect(() => {
    if (!generating && !synthesizingVoiceOnly) return;
    const t0 = Date.now();
    setProdElapsedSec(0);
    const id = setInterval(() => {
      setProdElapsedSec(+((Date.now() - t0) / 1000).toFixed(1));
    }, 300);
    return () => clearInterval(id);
  }, [generating, synthesizingVoiceOnly]);

  const { cues, totalSec: ttsTotalSec } = useMemo(
    () =>
      compilePodcastCues(activeEpisode, {
        includeCoach: includeCoachAudio,
        repeatHrAfterIt: true,
      }),
    [activeEpisode, includeCoachAudio]
  );

  const hasStudioAudio = Boolean(studioAudioUrl);
  const currentCue = cues[cueIndex] || cues[0] || null;

  // Determine which narrative block is currently playing in AI Studio WAV mode
  const activeBlockIdx = useMemo(() => {
    if (hasStudioAudio && studioMeta?.blockRanges?.length) {
      const match = studioMeta.blockRanges.find(
        (r) => studioCurrentSec >= r.startSec && studioCurrentSec <= r.endSec + 0.5
      );
      return match ? match.blockIndex : 0;
    }
    return currentCue?.blockIndex ?? 0;
  }, [hasStudioAudio, studioMeta, studioCurrentSec, currentCue]);

  const recommendedTopics = useMemo(() => {
    const base = getRecommendedTopics(tasteProfile, 12);
    if (selectedMacro === 'all') return base.slice(0, 5);
    return PODCAST_TOPIC_POOL.filter((t) => t.macro === selectedMacro).slice(0, 6);
  }, [tasteProfile, selectedMacro, feedSeed]);

  useEffect(() => {
    return () => {
      playTokenRef.current += 1;
      if (studioAudioRef.current) {
        studioAudioRef.current.pause();
      }
      haltAllPodcastAudio();
    };
  }, []);

  // Sync playbackRate on HTML5 <audio>
  useEffect(() => {
    if (studioAudioRef.current) {
      studioAudioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, studioAudioUrl]);

  // =================== PLAYBACK ENGINE (AI STUDIO WAV PRIMARY + TTS BACKUP) ===================
  const playEpisode = async (startFromCueIdx = cueIndex) => {
    if (hasStudioAudio && studioAudioRef.current) {
      playTokenRef.current += 1;
      haltAllPodcastAudio();
      studioAudioRef.current.playbackRate = playbackSpeed;
      try {
        await studioAudioRef.current.play();
        setIsPlaying(true);
        syncLockscreenMediaSession({
          episode: activeEpisode,
          currentCue: {
            kind: 'hr',
            displayText: '🎙️ Marko & Elena — Voci AI Studio HD',
          },
          isPlaying: true,
          elapsedSec: studioAudioRef.current.currentTime || 0,
          totalSec: studioDurationSec || studioMeta?.totalDurationSec || 120,
          onPlay: () => playEpisode(),
          onPause: () => pausePlayback(true),
          onRewind10s: () => seekBySeconds(-10),
          onForward10s: () => seekBySeconds(10),
          onPrevEpisode: () => skipEpisode(-1),
          onNextEpisode: () => skipEpisode(1),
        });
      } catch {}
      return;
    }

    // Fallback TTS Cue Runner (if episode doesn't have Studio WAV yet)
    if (!cues.length) return;
    const myToken = ++playTokenRef.current;
    setIsPlaying(true);
    startScreenOffKeepAlive();

    let idx = Math.max(0, Math.min(cues.length - 1, startFromCueIdx));
    while (playTokenRef.current === myToken) {
      const cue = cues[idx];
      if (!cue) break;
      setCueIndex(idx);

      syncLockscreenMediaSession({
        episode: activeEpisode,
        currentCue: cue,
        isPlaying: true,
        elapsedSec: cue.startSec,
        totalSec: ttsTotalSec,
        onPlay: () => playEpisode(idx),
        onPause: () => pausePlayback(true),
        onRewind10s: () => seekBySeconds(-10),
        onForward10s: () => seekBySeconds(10),
        onPrevEpisode: () => skipEpisode(-1),
        onNextEpisode: () => skipEpisode(1),
      });

      await playSingleCue(cue, playbackSpeed);
      if (playTokenRef.current !== myToken) break;

      await new Promise((r) => setTimeout(r, cue.pauseAfterMs || 450));
      if (playTokenRef.current !== myToken) break;

      if (loopMode === 'block') {
        const cb = cue.blockIndex;
        const nc = cues[idx + 1];
        if (!nc || nc.blockIndex !== cb) {
          idx = cues.findIndex((c) => c.blockIndex === cb);
          continue;
        }
      }

      if (idx + 1 < cues.length) {
        idx += 1;
      } else if (loopMode === 'episode') {
        idx = 0;
      } else {
        await recordActivity({
          xp: (activeEpisode?.durationMins || 4) * 15,
          gems: 12,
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
    if (studioAudioRef.current) {
      studioAudioRef.current.pause();
    }
    if (keepCardOnLockscreen) {
      pausePodcastAudioKeepSession({
        episode: activeEpisode,
        currentCue: hasStudioAudio
          ? { displayText: '🎙️ Marko & Elena (In pausa)' }
          : currentCue,
        elapsedSec: hasStudioAudio ? studioCurrentSec : currentCue?.startSec || 0,
        totalSec: hasStudioAudio ? studioDurationSec : ttsTotalSec,
      });
    } else {
      haltAllPodcastAudio();
    }
  };

  const seekBySeconds = (deltaSec) => {
    playPopSound();
    if (hasStudioAudio && studioAudioRef.current) {
      const dur = studioAudioRef.current.duration || studioDurationSec || 120;
      const nextTime = Math.max(0, Math.min(dur, studioAudioRef.current.currentTime + deltaSec));
      studioAudioRef.current.currentTime = nextTime;
      setStudioCurrentSec(nextTime);
      return;
    }
    const target =
      deltaSec < 0
        ? findCueIndexMinusSeconds(cues, cueIndex, Math.abs(deltaSec))
        : findCueIndexPlusSeconds(cues, cueIndex, deltaSec);
    setCueIndex(target);
    if (isPlaying) playEpisode(target);
  };

  const jumpToBlock = (blockIdx) => {
    playPopSound();
    if (hasStudioAudio && studioAudioRef.current && studioMeta?.blockRanges?.[blockIdx]) {
      studioAudioRef.current.currentTime = studioMeta.blockRanges[blockIdx].startSec;
      setStudioCurrentSec(studioMeta.blockRanges[blockIdx].startSec);
      playEpisode();
      return;
    }
    const targetIdx = cues.findIndex((c) => c.blockIndex === blockIdx);
    if (targetIdx >= 0) playEpisode(targetIdx);
  };

  const skipEpisode = (delta) => {
    playPopSound();
    pausePlayback(false);
    const currentPos = episodes.findIndex((e) => e.id === activeEpisode?.id);
    const nextPos = (Math.max(0, currentPos) + delta + episodes.length) % episodes.length;
    const nextEp = episodes[nextPos];
    if (nextEp) setActiveEpId(nextEp.id);
  };

  // Listen for hardware taps from Xiaomi 17T Pro Dynamic Island & Lockscreen Spotify Card
  const stateRef = useRef({ hasStudioAudio: false, cueIndex: 0 });
  useEffect(() => {
    stateRef.current = { hasStudioAudio, cueIndex };
  }, [hasStudioAudio, cueIndex]);

  useEffect(() => {
    let subHandle = null;
    addNativeMediaControlListener((evt) => {
      const act = evt?.action;
      if (act === 'play') playEpisode(stateRef.current.cueIndex);
      else if (act === 'pause') pausePlayback(true);
      else if (act === 'rewind10') seekBySeconds(-10);
      else if (act === 'forward10' || act === 'next') seekBySeconds(10);
      else if (act === 'seek' && typeof evt?.seekPosMs === 'number' && evt.seekPosMs >= 0) {
        const targetSec = evt.seekPosMs / 1000;
        if (studioAudioRef.current && stateRef.current.hasStudioAudio) {
          studioAudioRef.current.currentTime = targetSec;
          setStudioCurrentSec(targetSec);
        }
      } else if (act === 'stop') {
        pausePlayback(false);
      }
    }).then((h) => {
      subHandle = h;
    });
    return () => {
      if (subHandle && typeof subHandle.remove === 'function') subHandle.remove();
    };
  }, [activeEpisode?.id, studioAudioUrl]);

  // =================== GENERATE NEW AI PODCAST WITH LIVE LOGS & DIAGNOSTICS ===================
  const appendLog = (line) => {
    setProdLogs((prev) => [...prev, line]);
  };

  const generateNewPodcast = async ({
    topicTitle,
    macroCategory = 'attualita_bcs',
    region = 'BCS',
  }) => {
    pausePlayback(false);
    setGenerating(true);
    setProdError(null);
    setProdPct(5);
    setProdStage('Inizializzazione studio AI...');
    setProdLogs([]);
    playPopSound();

    const tasteDirective = buildTasteDirective(tasteProfile);

    const res = await produceAiPodcastEpisode({
      topicTitle,
      macroCategory,
      region,
      level,
      durationMins,
      tasteDirective,
      synthesizeVoice: synthesizeAiVoice,
      onProgress: (pct, stageText) => {
        setProdPct(pct);
        setProdStage(stageText);
      },
      onLog: appendLog,
    });

    setGenerating(false);

    if (!res.ok) {
      playErrorSound();
      setProdError(res.errorInfo);
      return;
    }

    if (res.voiceWarning) {
      setProdError(res.voiceWarning);
    }

    setActiveEpId(res.episode.id);
    if (res.audioRecord?.wavBlob) {
      const url = URL.createObjectURL(res.audioRecord.wavBlob);
      setStudioAudioUrl(url);
      setStudioMeta({
        totalDurationSec: res.audioRecord.totalDurationSec,
        blockRanges: res.audioRecord.blockRanges,
      });
      setStudioDurationSec(res.audioRecord.totalDurationSec);
    }

    playStreakFanfare();
    if (!res.voiceWarning) {
      setViewTab('player');
    }
  };

  // Synthesize Expressive AI Studio Voice (Marko & Elena) for an already-existing episode!
  const handleSynthesizeStudioVoiceForCurrent = async () => {
    if (!activeEpisode || synthesizingVoiceOnly) return;
    pausePlayback(false);
    setSynthesizingVoiceOnly(true);
    setProdError(null);
    setProdLogs([`[${new Date().toLocaleTimeString('it-IT')}] 🎙️ Avvio interpretazione vocale AI per "${activeEpisode.title}"...`]);
    setProdPct(25);
    setProdStage('Connessione agli attori vocali AI (Marko & Elena)...');

    const apiKey = await resolveEffectiveClientApiKey();
    const res = await synthesizeEpisodeStudioAudio({
      episode: activeEpisode,
      apiKey,
      onLog: (m) => appendLog(`[${new Date().toLocaleTimeString('it-IT')}] ${m}`),
      onProgress: (pct, stage) => {
        setProdPct(pct);
        setProdStage(stage);
      },
    });

    setSynthesizingVoiceOnly(false);

    if (!res.ok) {
      playErrorSound();
      setProdError(res.errorInfo);
      return;
    }

    const url = URL.createObjectURL(res.audioRecord.wavBlob);
    setStudioAudioUrl(url);
    setStudioMeta({
      totalDurationSec: res.audioRecord.totalDurationSec,
      blockRanges: res.audioRecord.blockRanges,
    });
    setStudioDurationSec(res.audioRecord.totalDurationSec);
    playStreakFanfare();
  };

  const handleSaveInlineKeyAndTest = async (e) => {
    e.preventDefault();
    if (!inlineKeyInput.trim() || !db) return;
    setTestingConn(true);
    const cleaned = inlineKeyInput.trim().replace(/^['"]|['"]$/g, '');
    await db.profile.update('main', { customApiKey: cleaned });
    const diag = await testGeminiConnection(cleaned);
    setTestingConn(false);
    setProdLogs(diag.logs || []);
    if (diag.ok) {
      playCorrectSound();
      setProdError(null);
      setInlineKeyInput('');
    } else {
      playErrorSound();
      setProdError(diag.errorInfo);
    }
  };

  const handleRunDiagnosticCheck = async () => {
    playPopSound();
    setTestingConn(true);
    setProdError(null);
    const diag = await testGeminiConnection();
    setTestingConn(false);
    setProdLogs(diag.logs || []);
    if (diag.ok) {
      playCorrectSound();
    } else {
      playErrorSound();
      setProdError(diag.errorInfo);
    }
  };

  const effectiveElapsed = hasStudioAudio ? studioCurrentSec : currentCue?.startSec || 0;
  const effectiveTotal = hasStudioAudio
    ? Math.max(1, studioDurationSec || studioMeta?.totalDurationSec || 120)
    : Math.max(1, ttsTotalSec);
  const progressPct = Math.min(100, Math.round((effectiveElapsed / effectiveTotal) * 100));

  const formatMMSS = (sec) => {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  };

  return (
    <div className="space-y-4 max-w-full overflow-x-hidden">
      {/* Hidden Real HTML5 Studio Audio Element (24kHz WAV Multi-Speaker Marko & Elena) */}
      {studioAudioUrl && (
        <audio
          ref={studioAudioRef}
          src={studioAudioUrl}
          preload="auto"
          onLoadedMetadata={(e) => {
            if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
              setStudioDurationSec(Math.round(e.currentTarget.duration));
            }
          }}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime || 0;
            setStudioCurrentSec(t);

            // Block loop support on real WAV audio!
            if (loopMode === 'block' && studioMeta?.blockRanges?.[activeBlockIdx]) {
              const rng = studioMeta.blockRanges[activeBlockIdx];
              if (t >= rng.endSec) {
                e.currentTarget.currentTime = rng.startSec;
              }
            }

            syncLockscreenMediaSession({
              episode: activeEpisode,
              currentCue: {
                kind: 'hr',
                displayText: `🎙️ Marko & Elena · Blocco ${activeBlockIdx + 1}/${
                  activeEpisode?.blocks?.length || 1
                }`,
              },
              isPlaying: !e.currentTarget.paused,
              elapsedSec: t,
              totalSec: e.currentTarget.duration || studioDurationSec || 120,
              onPlay: () => playEpisode(),
              onPause: () => pausePlayback(true),
              onRewind10s: () => seekBySeconds(-10),
              onForward10s: () => seekBySeconds(10),
              onPrevEpisode: () => skipEpisode(-1),
              onNextEpisode: () => skipEpisode(1),
            });
          }}
          onEnded={async () => {
            if (loopMode === 'episode' && studioAudioRef.current) {
              studioAudioRef.current.currentTime = 0;
              studioAudioRef.current.play().catch(() => {});
              return;
            }
            setIsPlaying(false);
            await recordActivity({
              xp: (activeEpisode?.durationMins || 4) * 15,
              gems: 15,
              readingMins: activeEpisode?.durationMins || 4,
            });
            playStreakFanfare();
          }}
        />
      )}

      {/* Top Navigation Switcher */}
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
          <Music className="w-3.5 h-3.5 shrink-0" /> Musica
        </Link>
      </div>

      {/* LIVE PRODUCTION CONSOLE, PROGRESS & ERROR DIAGNOSTICS (Visible whenever generating, testing, or logging!) */}
      {(generating || synthesizingVoiceOnly || prodError || prodLogs.length > 0) && (
        <div className="p-4 rounded-3xl bg-[#0F172A] text-white border-2 border-[#00C4B4] shadow-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase text-[#00C4B4] flex items-center gap-1.5">
              <Terminal className="w-4 h-4" />
              {generating || synthesizingVoiceOnly
                ? `Studio AI in Produzione (${prodElapsedSec}s)`
                : 'Console Diagnostica & Stato AI'}
            </span>
            {!generating && !synthesizingVoiceOnly && (
              <button
                onClick={() => {
                  setProdLogs([]);
                  setProdError(null);
                }}
                className="text-[10px] font-black text-slate-400 underline"
              >
                Chiudi Log
              </button>
            )}
          </div>

          {(generating || synthesizingVoiceOnly) && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-black">
                <span className="text-[#FFC800] truncate">{prodStage}</span>
                <span>{prodPct}%</span>
              </div>
              <div className="h-3 rounded-full bg-slate-800 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00C4B4] via-[#58CC02] to-[#FFC800] transition-all duration-300"
                  style={{ width: `${Math.max(6, prodPct)}%` }}
                />
              </div>
            </div>
          )}

          {/* Detailed Error Classification Box (Credits 429 vs Invalid Key vs Network) */}
          {prodError && (
            <div className="p-3 rounded-2xl bg-[#FF4B4B]/20 border-2 border-[#FF4B4B] space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-[#FFC800] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-[#FFC800]">{prodError.titleIt}</p>
                  <p className="text-[11px] font-bold text-slate-200 mt-0.5 leading-relaxed">
                    {prodError.detailIt}
                  </p>
                </div>
              </div>

              {(prodError.code === 'MISSING_KEY' || prodError.code === 'INVALID_KEY') && (
                <form onSubmit={handleSaveInlineKeyAndTest} className="space-y-2 pt-1">
                  <input
                    type="password"
                    value={inlineKeyInput}
                    onChange={(e) => setInlineKeyInput(e.target.value)}
                    placeholder="Incolla qui la chiave Gemini AIzaSy..."
                    className="w-full rounded-xl px-3 py-2 text-xs font-bold bg-slate-900 text-white border border-slate-600"
                  />
                  <button
                    type="submit"
                    disabled={!inlineKeyInput.trim() || testingConn}
                    className="w-full btn-gold min-h-[38px] py-1.5 text-xs"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {testingConn ? 'Verifica in corso...' : 'Salva Chiave & Verifica Subito'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Timestamped Log Lines */}
          {prodLogs.length > 0 && (
            <div className="max-h-36 overflow-y-auto rounded-2xl bg-black/45 p-2.5 font-mono text-[10px] space-y-1 text-emerald-300">
              {prodLogs.map((line, i) => (
                <div key={i} className="leading-snug break-words">
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: AI PODCAST GENERATOR & PERSONALIZED FEED ================= */}
      {viewTab === 'generator' && (
        <div className="space-y-4">
          <div className="card-surface p-4 space-y-3.5 border-2 border-[#FFC800]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <DubroMascot mood={generating ? 'excited' : 'sunglasses'} size={64} />
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FFC800]/25 text-[#B45309] dark:text-[#FFC800]">
                    Gemini 3.5 + Voci AI Marko & Elena
                  </span>
                  <h1 className="text-base font-black mt-0.5 leading-tight">
                    Studio Produzione Podcast AI
                  </h1>
                </div>
              </div>

              <button
                onClick={handleRunDiagnosticCheck}
                disabled={testingConn || generating}
                className="btn-neutral min-h-[36px] py-1.5 px-2.5 text-[10px] shrink-0"
                title="Testa connessione e crediti Gemini"
              >
                {testingConn ? 'Test...' : '🩺 Test AI'}
              </button>
            </div>

            {/* Expressive Multi-Speaker AI Voice Toggle */}
            <button
              type="button"
              onClick={() => {
                playPopSound();
                setSynthesizeAiVoice(!synthesizeAiVoice);
              }}
              className={`w-full p-3 rounded-2xl border-2 flex items-center justify-between text-left transition-all ${
                synthesizeAiVoice
                  ? 'bg-[#58CC02]/15 border-[#58CC02]'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Mic2 className="w-5 h-5 text-[#58CC02] shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-black block">
                    Voci Attori AI Espressive (Marko & Elena · 24kHz HD)
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 block">
                    Interpretazione radiofonica calda e naturale al posto del TTS del telefono!
                  </span>
                </div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                  synthesizeAiVoice ? 'bg-[#58CC02] text-white' : 'bg-slate-300 text-slate-700'
                }`}
              >
                {synthesizeAiVoice ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* 1. Duration (2 to 10 mins) */}
            <div>
              <span className="text-[11px] font-black uppercase text-slate-400 block mb-1.5">
                1. Lunghezza Episodio (2 – 10 Minuti):
              </span>
              <div className="grid grid-cols-5 gap-1.5">
                {DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    disabled={generating}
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

            {/* 2. Difficulty Level */}
            <div>
              <span className="text-[11px] font-black uppercase text-slate-400 block mb-1.5">
                2. Livello Linguaggio:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {LEVELS.map((lv) => (
                  <button
                    key={lv.id}
                    disabled={generating}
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
                3A. Scrivi Tu un Tema o Attualità BCS:
              </span>
              <input
                type="text"
                value={customTopic}
                disabled={generating}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="Es: Attualità tra Croazia, Serbia, Bosnia e Montenegro, o Estate a Spalato..."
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
                  {generating ? 'In produzione...' : 'Produci Tema Tuo'}
                </button>
                <button
                  disabled={generating}
                  onClick={() => {
                    const pool =
                      selectedMacro === 'all'
                        ? PODCAST_TOPIC_POOL
                        : PODCAST_TOPIC_POOL.filter((t) => t.macro === selectedMacro);
                    const pick =
                      pool[Math.floor(Math.random() * pool.length)] || PODCAST_TOPIC_POOL[0];
                    generateNewPodcast({
                      topicTitle: pick.title,
                      macroCategory: pick.macro,
                      region: pick.region,
                    });
                  }}
                  className="btn-gold text-xs disabled:opacity-40"
                >
                  <Shuffle className="w-4 h-4" />
                  {generating ? 'Attendi...' : 'Random dal Pool!'}
                </button>
              </div>
            </div>
          </div>

          {/* Personalized AI Taste Feed ("Per Te") */}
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
                  className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-[#00C4B4]/10 border-2 border-slate-200 dark:border-slate-700 transition-all flex items-center justify-between gap-2 disabled:opacity-50"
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

          {/* Saved Episodes Archive */}
          <div className="card-surface p-4 space-y-2.5">
            <h3 className="text-xs font-black uppercase text-slate-400">
              Libreria Episodi ({episodes.length})
            </h3>
            <div className="space-y-2">
              {episodes.map((ep) => (
                <button
                  key={ep.id}
                  onClick={() => {
                    playPopSound();
                    pausePlayback(false);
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
                      {ep.level} · {ep.durationMins}m · {ep.region || 'BCS'}
                      {ep.hasStudioAudio ? ' · 🎙️ Voce AI HD' : ''}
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

      {/* ================= TAB 1: STUDIO PLAYER, TRANSCRIPT, QUIZ & VAULT ================= */}
      {viewTab === 'player' && activeEpisode && (
        <div className="space-y-4">
          <div className="p-5 rounded-3xl bg-gradient-to-b from-[#0B132B] to-[#16213E] text-white border-2 border-[#00C4B4] shadow-xl space-y-4">
            {/* Top Meta + Like/Dislike + Save */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-[#00C4B4]/25 text-[#00C4B4] text-[10px] font-black uppercase">
                  {activeEpisode.region || 'BCS'} · {activeEpisode.level} · ~{activeEpisode.durationMins}m
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    hasStudioAudio
                      ? 'bg-[#58CC02]/25 text-[#58CC02]'
                      : 'bg-[#FFC800]/20 text-[#FFC800]'
                  }`}
                >
                  {hasStudioAudio ? '🎙️ Voci AI Marko & Elena' : '📱 Voce Base (Upgrade AI ↓)'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={async () => {
                    playPopSound();
                    const nextRating = activeEpisode.rating === 1 ? 0 : 1;
                    await ratePodcastEpisode(activeEpisode, nextRating);
                    if (nextRating === 1) playCorrectSound();
                  }}
                  className={`p-2 rounded-xl transition-all ${
                    activeEpisode.rating === 1
                      ? 'bg-[#58CC02] text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                  title="Like: affina il tuo Feed AI"
                >
                  <ThumbsUp className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    playPopSound();
                    const nextRating = activeEpisode.rating === -1 ? 0 : -1;
                    await ratePodcastEpisode(activeEpisode, nextRating);
                  }}
                  className={`p-2 rounded-xl transition-all ${
                    activeEpisode.rating === -1
                      ? 'bg-[#FF5A36] text-white'
                      : 'bg-white/10 text-slate-300'
                  }`}
                  title="Dislike: meno temi simili"
                >
                  <ThumbsDown className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    if (!db) return;
                    playPopSound();
                    await db.podcasts.put({
                      ...activeEpisode,
                      saved: !activeEpisode.saved,
                    });
                  }}
                  className={`p-2 rounded-xl transition-all ${
                    activeEpisode.saved
                      ? 'bg-[#FFC800] text-[#0F172A]'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>
              </div>
            </div>

            {/* Episode Title & Mascot */}
            <div className="flex items-center gap-3">
              <DubroMascot mood={isPlaying ? 'sunglasses' : 'happy'} size={74} />
              <div className="min-w-0 flex-1">
                <h1 className="text-base font-black leading-snug line-clamp-2">
                  {activeEpisode.title}
                </h1>
                <span className="text-[11px] font-bold text-[#FFC800] block mt-0.5">
                  {hasStudioAudio
                    ? '✨ Interpretato dagli attori vocali AI Marko & Elena (24kHz HD)'
                    : 'Tocca il bottone giallo sotto per generare le Voci AI Espressive!'}
                </span>
              </div>
            </div>

            {/* 1-Tap Upgrade to Expressive AI Studio Voice if not yet generated for this episode! */}
            {!hasStudioAudio && (
              <button
                onClick={handleSynthesizeStudioVoiceForCurrent}
                disabled={synthesizingVoiceOnly}
                className="w-full btn-gold text-xs py-2.5"
              >
                <Mic2 className="w-4 h-4" />
                {synthesizingVoiceOnly
                  ? `Registrazione Voci AI in corso (${prodPct}%)...`
                  : '🎙️ Interpreta Episodio con Voci AI Studio (Marko & Elena)'}
              </button>
            )}

            {/* Draggable / Scrubbable Timeline Seekbar */}
            <div className="space-y-1.5">
              {hasStudioAudio ? (
                <input
                  type="range"
                  min={0}
                  max={effectiveTotal}
                  step={0.5}
                  value={Math.min(effectiveTotal, effectiveElapsed)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setStudioCurrentSec(val);
                    if (studioAudioRef.current) {
                      studioAudioRef.current.currentTime = val;
                    }
                  }}
                  className="w-full accent-[#58CC02] h-2 bg-white/20 rounded-lg cursor-pointer"
                />
              ) : (
                <div className="h-2.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#00C4B4] to-[#58CC02] rounded-full transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>{formatMMSS(effectiveElapsed)}</span>
                <span>
                  Blocco {activeBlockIdx + 1}/{activeEpisode.blocks?.length || 1}
                </span>
                <span>{formatMMSS(effectiveTotal)}</span>
              </div>
            </div>

            {/* Transport Controls: Prev Ep, -10s, Play/Pause, +10s, Next Ep */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                onClick={() => skipEpisode(-1)}
                className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95"
                title="Episodio precedente"
              >
                <SkipBack className="w-5 h-5" />
              </button>

              <button
                onClick={() => seekBySeconds(-10)}
                className="px-3 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center gap-1 font-black text-xs"
              >
                <RotateCcw className="w-4 h-4 text-[#FFC800]" /> -10s
              </button>

              {isPlaying ? (
                <button
                  onClick={() => pausePlayback(true)}
                  className="w-16 h-16 rounded-full bg-[#FF5A36] border-b-4 border-[#C93B1B] flex items-center justify-center shadow-lg active:translate-y-[2px] shrink-0"
                  aria-label="Pausa"
                >
                  <Pause className="w-7 h-7 fill-current" />
                </button>
              ) : (
                <button
                  onClick={() => playEpisode(cueIndex)}
                  className="w-16 h-16 rounded-full bg-[#58CC02] border-b-4 border-[#3B8C00] flex items-center justify-center shadow-lg active:translate-y-[2px] shrink-0"
                  aria-label="Play"
                >
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </button>
              )}

              <button
                onClick={() => seekBySeconds(10)}
                className="px-3 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center gap-1 font-black text-xs"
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

            {/* Speed & Loop Controls */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => {
                  playPopSound();
                  setLoopMode((p) =>
                    p === 'off' ? 'episode' : p === 'episode' ? 'block' : 'off'
                  );
                }}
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
                  setPlaybackSpeed((s) =>
                    s === 0.85 ? 1.0 : s === 1.0 ? 1.15 : 0.85
                  );
                }}
                className="py-2 px-3 rounded-xl text-[11px] font-black bg-white/10 text-[#00C4B4] flex items-center justify-center gap-1.5"
              >
                ⚡ Velocità: {playbackSpeed}x
              </button>
            </div>
          </div>

          {/* Interactive Transcript & Word-by-Word Grammar Breakdowns */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">📜 Trascrizione & Spiegazioni Grammaticali</h2>
              <button
                onClick={() => setViewTab('generator')}
                className="text-xs font-black text-[#00A896]"
              >
                + Nuovo Podcast AI →
              </button>
            </div>

            {(activeEpisode.blocks || []).map((block, bIdx) => {
              const isBlockActive = activeBlockIdx === bIdx;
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
                      onClick={() => jumpToBlock(bIdx)}
                      className="text-xs font-black text-[#00A896] flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Ascolta da qui
                    </button>
                  </div>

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
                            title="Pronuncia singola frase"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-xs font-bold text-slate-500">🇮🇹 {sent.it}</p>
                      </div>
                    ))}
                  </div>

                  {block.coachExplanationIt && (
                    <div className="p-3.5 rounded-2xl bg-[#FFC800]/15 border-2 border-[#FFC800]/45 space-y-2">
                      <span className="text-[10px] font-black uppercase text-[#B45309] dark:text-[#FFC800] block">
                        🦅 Elena Coach — Analisi Parola per Parola & Regole
                      </span>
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

          {/* Post-Podcast Bilingual Quiz */}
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

          {/* Save New Words & Grammar Forms to Vault */}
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
                  onClick={async () => {
                    await bulkAddToVault(
                      activeEpisode.vaultWords.map((w) => ({
                        ...w,
                        category: 'Podcast AI',
                        example: activeEpisode.title,
                      }))
                    );
                    playStreakFanfare();
                    setBulkSavedDone(true);
                  }}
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
