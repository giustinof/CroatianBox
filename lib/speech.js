// Zero-Cost Native Voice Engine (Web Speech API: TTS & STT for hr-HR / sr-RS / bs-BA + it-IT)

let cachedVoices = [];

export function initVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const load = () => {
    cachedVoices = window.speechSynthesis.getVoices() || [];
  };
  load();
  window.speechSynthesis.onvoiceschanged = load;
  return cachedVoices;
}

export function findBestVoice(preferredLang = 'hr-HR') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = cachedVoices.length ? cachedVoices : window.speechSynthesis.getVoices();
  if (!voices || !voices.length) return null;

  if (preferredLang.startsWith('it')) {
    return (
      voices.find((v) => v.lang.toLowerCase() === 'it-it') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('it')) ||
      null
    );
  }

  const priorities = ['hr-hr', 'hr', 'sr-rs', 'sr', 'bs-ba', 'bs', 'sl-si'];
  for (const target of priorities) {
    const match = voices.find((v) => v.lang.toLowerCase() === target || v.lang.toLowerCase().startsWith(target + '-'));
    if (match) return match;
  }
  return null;
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text, { lang = 'hr-HR', rate = 1.0, pitch = 1.0, onEnd = null } = {}) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      if (onEnd) onEnd();
      resolve(false);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = findBestVoice(lang);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = lang;
    }

    utterance.rate = Math.max(0.65, Math.min(1.35, rate));
    utterance.pitch = pitch;

    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      if (onEnd) onEnd();
      resolve(ok);
    };

    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);

    // Safety fallback timeout in case browser speechSynthesis hangs
    const estimatedMs = Math.max(3500, text.length * 110);
    setTimeout(() => finish(true), estimatedMs);

    window.speechSynthesis.speak(utterance);
  });
}

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startSpeechRecognition({
  lang = 'hr-HR',
  interimResults = true,
  continuous = false,
  onResult,
  onEnd,
  onError,
} = {}) {
  if (typeof window === 'undefined') return null;
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    if (onError) onError('Il tuo browser non supporta il riconoscimento vocale nativo (usa Chrome, Edge o Safari aggiornato).');
    return null;
  }

  const recognition = new SpeechRec();
  recognition.lang = lang;
  recognition.interimResults = interimResults;
  recognition.continuous = continuous;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let finalTranscript = '';
    let interimTranscript = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += piece;
      } else {
        interimTranscript += piece;
      }
    }
    if (onResult) {
      onResult({
        transcript: (finalTranscript || interimTranscript).trim(),
        isFinal: Boolean(finalTranscript),
      });
    }
  };

  recognition.onerror = (event) => {
    if (onError) onError(event.error || 'mic_error');
  };

  recognition.onend = () => {
    if (onEnd) onEnd();
  };

  try {
    recognition.start();
  } catch (err) {
    if (onError) onError(err.message);
  }

  return recognition;
}

// Normalize Croatian diacritics for phonetic comparison
function stripDiacritics(str) {
  return str
    .toLowerCase()
    .replace(/dž/g, 'dz')
    .replace(/[čć]/g, 'c')
    .replace(/đ/g, 'dj')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim();
}

function cleanWord(str) {
  return str
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .trim();
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

// Visual Shadowing Analyzer: compares spoken Croatian transcript word-by-word against target line
export function analyzeShadowing(targetSentence, spokenTranscript) {
  const targetTokens = targetSentence.split(/\s+/).filter(Boolean);
  const spokenTokens = (spokenTranscript || '')
    .split(/\s+/)
    .map(cleanWord)
    .filter(Boolean);

  if (!spokenTokens.length) {
    return {
      accuracy: 0,
      hasDiacriticWarning: false,
      words: targetTokens.map((w) => ({
        word: w,
        status: 'missed', // 'exact' | 'close' | 'missed'
        note: 'Non rilevato',
      })),
    };
  }

  let totalPoints = 0;
  let hasDiacriticWarning = false;

  const words = targetTokens.map((rawTarget, idx) => {
    const targetClean = cleanWord(rawTarget);
    const targetBase = stripDiacritics(targetClean);

    // Search nearby spoken window around idx
    const windowStart = Math.max(0, idx - 2);
    const windowEnd = Math.min(spokenTokens.length - 1, idx + 2);

    let bestStatus = 'missed';
    let bestNote = 'Suono mancato';
    let bestScore = 0;

    for (let j = windowStart; j <= windowEnd; j++) {
      const sp = spokenTokens[j];
      if (!sp) continue;
      if (sp === targetClean) {
        bestStatus = 'exact';
        bestNote = 'Perfetto';
        bestScore = 1;
        break;
      }
      const spBase = stripDiacritics(sp);
      if (spBase === targetBase) {
        bestStatus = 'close';
        bestNote = 'Attenzione a č/ć/š/ž/đ!';
        bestScore = 0.78;
        hasDiacriticWarning = true;
      } else {
        const dist = levenshtein(spBase, targetBase);
        const maxLen = Math.max(spBase.length, targetBase.length, 1);
        const sim = 1 - dist / maxLen;
        if (sim >= 0.68 && bestScore < 0.7) {
          bestStatus = 'close';
          bestNote = `Simile ("${sp}")`;
          bestScore = 0.68;
        }
      }
    }

    totalPoints += bestScore;
    return {
      word: rawTarget,
      status: bestStatus,
      note: bestNote,
    };
  });

  const accuracy = Math.round((totalPoints / Math.max(1, targetTokens.length)) * 100);
  return {
    accuracy,
    hasDiacriticWarning,
    words,
  };
}
