import { speakText, stopSpeaking } from './speech';
import { updateXiaomiDynamicIsland, dismissXiaomiDynamicIsland } from './nativeBridge';

let keepAliveAudio = null;
let wakeLockSentinel = null;

// Generates a tiny valid 2-second nearly-silent stereo WAV Data URI so Android/HyperOS keeps the background audio thread & MediaSession alive when the phone screen is turned OFF!
function createSilentWavDataUri() {
  const sampleRate = 8000;
  const numSamples = sampleRate * 2;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Imperceptible micro-dither (amplitude 1 out of 32767) so Xiaomi HyperOS doesn't strip zero-amplitude stream
  for (let i = 0; i < numSamples; i++) {
    view.setInt16(44 + i * 2, i % 2 === 0 ? 1 : -1, true);
  }

  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${typeof btoa !== 'undefined' ? btoa(binary) : ''}`;
}

export function startScreenOffKeepAlive() {
  if (typeof window === 'undefined') return;
  try {
    if (!keepAliveAudio) {
      keepAliveAudio = new Audio(createSilentWavDataUri());
      keepAliveAudio.loop = true;
      keepAliveAudio.volume = 0.02;
      keepAliveAudio.setAttribute('playsinline', 'true');
    }
    keepAliveAudio.play().catch(() => {});
  } catch {
    // Ignore audio element restrictions
  }

  if ('wakeLock' in navigator && !wakeLockSentinel) {
    navigator.wakeLock
      .request('screen')
      .then((sentinel) => {
        wakeLockSentinel = sentinel;
        sentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
        });
      })
      .catch(() => {});
  }
}

export function stopScreenOffKeepAlive() {
  if (keepAliveAudio) {
    try {
      keepAliveAudio.pause();
    } catch {}
  }
  if (wakeLockSentinel) {
    try {
      wakeLockSentinel.release();
    } catch {}
    wakeLockSentinel = null;
  }
  dismissXiaomiDynamicIsland();
}

export function syncLockscreenMediaSession({
  episode,
  currentCue,
  isPlaying,
  elapsedSec = 0,
  totalSec = 120,
  onPlay,
  onPause,
  onRewind10s,
  onForward10s,
  onPrevEpisode,
  onNextEpisode,
}) {
  if (typeof window === 'undefined') return;

  // Update Xiaomi HyperOS Dynamic Island / Active Capsule if in Native APK
  updateXiaomiDynamicIsland({
    title: episode?.title || 'CroatianBox Podcast',
    subtitle: currentCue?.displayText || 'Croato + Italiano + Coach',
    progress: elapsedSec,
    maxProgress: Math.max(1, totalSec),
    isPlaying,
    mood: currentCue?.kind === 'coach' ? 'thinking' : 'sunglasses',
  });

  if (!('mediaSession' in navigator)) return;

  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: episode?.title || 'CroatianBox AI Podcast',
      artist:
        currentCue?.kind === 'coach'
          ? '🦅 Dubro Coach — Spiegazione Grammaticale'
          : currentCue?.kind === 'hr'
          ? `🇭🇷 ${currentCue.displayText}`
          : `🇮🇹 ${currentCue?.displayText || 'Podcast Bilingue'}`,
      album: `CroatianBox · Livello ${episode?.level || 'A1'} (${episode?.durationMins || 4} min)`,
      artwork: [
        { src: '/dubro-sunglasses.svg', sizes: '256x256', type: 'image/svg+xml' },
        { src: '/icon.svg', sizes: '512x512', type: 'image/svg+xml' },
      ],
    });

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

    if ('setPositionState' in navigator.mediaSession && totalSec > 0) {
      navigator.mediaSession.setPositionState({
        duration: Math.max(1, totalSec),
        playbackRate: 1.0,
        position: Math.min(totalSec, Math.max(0, elapsedSec)),
      });
    }

    navigator.mediaSession.setActionHandler('play', onPlay || null);
    navigator.mediaSession.setActionHandler('pause', onPause || null);
    navigator.mediaSession.setActionHandler('seekbackward', onRewind10s || null);
    navigator.mediaSession.setActionHandler('seekforward', onForward10s || null);
    navigator.mediaSession.setActionHandler('previoustrack', onPrevEpisode || null);
    navigator.mediaSession.setActionHandler('nexttrack', onNextEpisode || null);
  } catch {
    // Some older browsers partially implement mediaSession
  }
}

/**
 * Compiles a Podcast Episode into a linear, timestamped array of TTS Audio Cues
 * so -10s rewind, +10s forward, block loop, episode loop, and tap-to-jump work seamlessly.
 */
export function compilePodcastCues(episode, { includeCoach = true, repeatHrAfterIt = true } = {}) {
  if (!episode || !Array.isArray(episode.blocks)) return { cues: [], totalSec: 0 };

  const cues = [];
  let cursorSec = 0;

  const pushCue = (cue) => {
    const words = (cue.speakStr || '').split(/\s+/).filter(Boolean).length;
    const estSec = Math.max(2.2, +(words * 0.48 + (cue.pauseAfterMs || 450) / 1000).toFixed(1));
    cues.push({
      ...cue,
      index: cues.length,
      startSec: +cursorSec.toFixed(1),
      estSec,
    });
    cursorSec += estSec;
  };

  episode.blocks.forEach((block, bIdx) => {
    (block.sentences || []).forEach((sent, sIdx) => {
      // 1. Croatian sentence at clear native pace
      pushCue({
        kind: 'hr',
        lang: 'hr-HR',
        rateScale: 0.92,
        blockIndex: bIdx,
        sentenceIndex: sIdx,
        speakStr: sent.hr,
        displayText: sent.hr,
        subText: sent.it,
        pauseAfterMs: 500,
      });

      // 2. Italian sentence meaning
      pushCue({
        kind: 'it',
        lang: 'it-IT',
        rateScale: 1.04,
        blockIndex: bIdx,
        sentenceIndex: sIdx,
        speakStr: sent.it,
        displayText: sent.it,
        subText: sent.hr,
        pauseAfterMs: 450,
      });

      // 3. Quick reinforcement repeat in Croatian so the brain locks meaning + sound together
      if (repeatHrAfterIt) {
        pushCue({
          kind: 'hr_echo',
          lang: 'hr-HR',
          rateScale: 1.0,
          blockIndex: bIdx,
          sentenceIndex: sIdx,
          speakStr: sent.hr,
          displayText: sent.hr,
          subText: sent.it,
          pauseAfterMs: 650,
        });
      }
    });

    // 4. After the block's sentences, Coach explains word-by-word & every grammar rule!
    if (includeCoach && block.coachExplanationIt) {
      pushCue({
        kind: 'coach',
        lang: 'it-IT',
        rateScale: 1.03,
        blockIndex: bIdx,
        sentenceIndex: -1,
        speakStr: block.coachExplanationIt,
        displayText: block.coachExplanationIt,
        subText: `Spiegazione Grammaticale Blocco ${bIdx + 1}`,
        pauseAfterMs: 900,
      });
    }
  });

  return {
    cues,
    totalSec: Math.max(1, Math.round(cursorSec)),
  };
}

// Finds the exact cue index ~10 seconds earlier than currentCueIndex
export function findCueIndexMinusSeconds(cues, currentIndex, secondsBack = 10) {
  if (!cues.length || currentIndex <= 0) return 0;
  const currentStart = cues[currentIndex]?.startSec || 0;
  const targetTime = Math.max(0, currentStart - secondsBack);
  for (let i = currentIndex - 1; i >= 0; i--) {
    if (cues[i].startSec <= targetTime) {
      return i;
    }
  }
  return 0;
}

export function findCueIndexPlusSeconds(cues, currentIndex, secondsForward = 10) {
  if (!cues.length) return 0;
  const currentStart = cues[currentIndex]?.startSec || 0;
  const targetTime = currentStart + secondsForward;
  for (let i = currentIndex + 1; i < cues.length; i++) {
    if (cues[i].startSec >= targetTime) {
      return i;
    }
  }
  return cues.length - 1;
}

export async function playSingleCue(cue, baseSpeechRate = 1.0) {
  const effectiveRate =
    cue.lang === 'hr-HR'
      ? Math.max(0.68, Math.min(1.25, baseSpeechRate * (cue.rateScale || 1.0)))
      : cue.rateScale || 1.02;
  await speakText(cue.speakStr, { lang: cue.lang, rate: effectiveRate });
}

export function pausePodcastAudioKeepSession({
  episode,
  currentCue,
  elapsedSec = 0,
  totalSec = 120,
} = {}) {
  stopSpeaking();
  if (keepAliveAudio) {
    try {
      keepAliveAudio.pause();
    } catch {}
  }
  updateXiaomiDynamicIsland({
    title: episode?.title || 'CroatianBox Podcast',
    subtitle: currentCue?.displayText || 'In pausa',
    progress: elapsedSec,
    maxProgress: Math.max(10, totalSec),
    isPlaying: false,
    mood: 'happy',
  });
}

export function haltAllPodcastAudio() {
  stopSpeaking();
  stopScreenOffKeepAlive();
}
