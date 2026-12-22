import { db } from './db';
import { getAdaptiveContextSnapshot, getSlidingWindowHistory } from './adaptiveEngine';
import { isNativeAndroidApp } from './nativeBridge';
import {
  BALKAN_COACH_SYSTEM_PROMPT,
  SMART_MODELS,
  FAST_MODELS,
  sanitizeApiKey,
  generateGeminiJsonWithFallback,
} from './geminiCore';
import { synthesizeEpisodeStudioAudio } from './aiVoicePodcast';

function hashKey(prefix, payload) {
  const str = JSON.stringify(payload);
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return `${prefix}:${h}:${str.length}`;
}

export async function resolveEffectiveClientApiKey() {
  let profileKey = '';
  if (db) {
    const profile = await db.profile.get('main');
    profileKey = sanitizeApiKey(profile?.customApiKey || '');
  }
  const bundledApkKey = sanitizeApiKey(
    process.env.NEXT_PUBLIC_APK_DEFAULT_GEMINI_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
      ''
  );
  return profileKey || bundledApkKey || '';
}

/**
 * 1-Tap Live Diagnostic Connection Check for Settings & Podcast Console
 */
export async function testGeminiConnection(overrideKey = '') {
  const key = sanitizeApiKey(overrideKey) || (await resolveEffectiveClientApiKey());
  const logs = [];
  const log = (m) => logs.push(`[${new Date().toLocaleTimeString('it-IT')}] ${m}`);

  if (key) {
    log(`Chiave rilevata (${key.slice(0, 6)}... lunghezza ${key.length} caratteri).`);
    const res = await generateGeminiJsonWithFallback({
      apiKey: key,
      prompt: 'Rispondi SOLO con JSON: {"status":"OK","saluto":"Bog majstore, AI attiva!"}',
      models: FAST_MODELS,
      temperature: 0.2,
      onLog: log,
    });
    return {
      ok: res.ok,
      modelUsed: res.modelUsed,
      data: res.data,
      errorInfo: res.errorInfo,
      logs,
    };
  }

  if (!isNativeAndroidApp()) {
    log('Nessuna chiave locale: test tramite API server /api/ai/lesson...');
    try {
      const r = await fetch('/api/ai/lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitTitle: 'Test Connessione' }),
      });
      const j = await r.json();
      if (!j.offlineFallback) {
        log(`✅ Server Vercel connesso (${j.modelUsed || 'Gemini 3.5'})!`);
        return { ok: true, modelUsed: j.modelUsed || 'server', data: j, logs };
      }
      return { ok: false, errorInfo: j.errorInfo, logs };
    } catch (e) {
      return {
        ok: false,
        errorInfo: { titleIt: 'Errore connessione server', detailIt: e.message },
        logs,
      };
    }
  }

  return {
    ok: false,
    errorInfo: {
      code: 'MISSING_KEY',
      titleIt: 'Chiave Gemini Mancante nell’APK',
      detailIt:
        'Incolla la tua chiave AIzaSy... su Impostazioni (o nel box qui sotto) per sbloccare Podcast AI, Roleplay, Esaminatore Ufficiale e Drill Infiniti!',
    },
    logs,
  };
}

// Direct universal REST execution inside APK (or whenever client key is available!)
async function executeDirectClientPrompt(endpoint, body, apiKey, onLog = null) {
  if (endpoint.includes('/podcast')) {
    const numBlocks =
      (body.durationMins || 4) <= 2
        ? 2
        : (body.durationMins || 4) <= 4
        ? 3
        : (body.durationMins || 4) <= 6
        ? 4
        : (body.durationMins || 4) <= 8
        ? 5
        : 6;
    const sentencesPerBlock = (body.durationMins || 4) >= 8 ? 3 : 2;
    const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}
Genera un episodio PODCAST BILINGUE FULL-IMMERSION sul tema "${body.topicTitle}" (Macro: ${
      body.macroCategory || 'attualita_bcs'
    }, Regione: ${body.region || 'BCS'}, Livello: ${body.level || 'A1'}, ${numBlocks} blocchi da ${sentencesPerBlock} frasi ciascuno).
${body.adaptiveDirective || ''}
${body.tasteDirective || ''}

Restituisci SOLO JSON valido con chiavi:
{
  "title": "Titolo accattivante",
  "region": "HR | SRB | BIH | MNE | BCS",
  "tags": ["tag1", "tag2"],
  "blocks": [
    {
      "sentences": [{ "hr": "Frase croata...", "it": "Traduzione italiana..." }],
      "coachExplanationIt": "Spiegazione parlata calda e radiofonica parola per parola e di ogni regola grammaticale apparsa nel blocco...",
      "focusTerms": [{ "hr": "parola/forma", "it": "significato", "grammarTag": "Caso / Aspetto / Clitico" }]
    }
  ],
  "quiz": [
    {
      "type": "tf",
      "questionHr": "Domanda in croato...",
      "questionIt": "Domanda in italiano...",
      "options": ["Točno (Vero)", "Netočno (Falso)"],
      "correctIndex": 0,
      "explanationIt": "Spiegazione..."
    },
    {
      "type": "mc",
      "questionHr": "Domanda multipla in croato...",
      "questionIt": "Domanda multipla in italiano...",
      "options": ["Opzione A", "Opzione B", "Opzione C"],
      "correctIndex": 0,
      "explanationIt": "Spiegazione..."
    }
  ],
  "vaultWords": [
    { "hr": "espressione croata", "srb": "variante serba", "it": "traduzione", "grammarTag": "Caso / Regola" }
  ]
}`;
    const res = await generateGeminiJsonWithFallback({
      apiKey,
      prompt,
      models: SMART_MODELS,
      temperature: 0.78,
      onLog,
    });
    if (!res.ok) return { ok: false, errorInfo: res.errorInfo };
    return {
      ok: true,
      modelUsed: res.modelUsed,
      id: `pod-${Date.now()}`,
      macroCategory: body.macroCategory || 'attualita_bcs',
      level: body.level || 'A1',
      durationMins: body.durationMins || 4,
      saved: true,
      rating: 0,
      createdAt: new Date().toISOString(),
      ...res.data,
    };
  }

  if (endpoint.includes('/roleplay')) {
    const hist = (body.history || []).map((m) => `${m.role}: ${m.text}`).join('\n');
    const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}
Contesto: ${body.scenarioPrompt}
${body.isSurvival ? 'Se l’utente argomenta bene per 2-4 turni, imposta "scenarioResolved": true.' : ''}
${body.adaptiveDirective || ''}
Storia:\n${hist}
Utente dice: "${body.userMessage}"
Rispondi SOLO JSON: { "replyHr": "...", "replyIt": "...", "localUpgradeHr": "...", "localUpgradeIt": "...", "corrections": ["..."], "regionalTip": "...", "detectedErrorTag": null, "scenarioResolved": false }`;
    const res = await generateGeminiJsonWithFallback({
      apiKey,
      prompt,
      models: SMART_MODELS,
      temperature: 0.75,
      onLog,
    });
    return res.ok ? { ...res.data, modelUsed: res.modelUsed } : { offlineFallback: true, errorInfo: res.errorInfo };
  }

  if (endpoint.includes('/drill')) {
    const count = Math.min(8, Math.max(3, Number(body.count) || 4));
    const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}
${body.adaptiveDirective || ''}
Argomento focus: ${body.topicTitle || body.focusSkill || 'cases_core'}
Genera ${count} drill grammaticali croati per italiano.
Rispondi SOLO JSON: { "drills": [{ "skillId": "cases_core", "promptIt": "...", "targetHr": "...", "targetSrb": "...", "grammarHint": "..." }] }`;
    const res = await generateGeminiJsonWithFallback({
      apiKey,
      prompt,
      models: FAST_MODELS,
      temperature: 0.72,
      onLog,
    });
    return res.ok ? { ...res.data, modelUsed: res.modelUsed } : { offlineFallback: true, errorInfo: res.errorInfo };
  }

  if (endpoint.includes('/lesson')) {
    const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}
${body.adaptiveDirective || ''}
Unità: "${body.unitTitle}". Genera 1 battuta extra autentica.
Rispondi SOLO JSON: { "speaker": "...", "hr": "...", "srb": "...", "it": "...", "noteIt": "..." }`;
    const res = await generateGeminiJsonWithFallback({
      apiKey,
      prompt,
      models: FAST_MODELS,
      temperature: 0.75,
      onLog,
    });
    return res.ok ? { ...res.data, modelUsed: res.modelUsed } : { offlineFallback: true, errorInfo: res.errorInfo };
  }

  if (endpoint.includes('/evaluate')) {
    if (body.examMode) {
      const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}
ESAMINATORE UFFICIALE CROATICUM livello ${body.cefrLevel || 'A1'}.
Traccia: "${body.promptIt}"
Testo candidato: "${body.userComposition || body.spokenHr}"
Valuta su 0-100. Rispondi SOLO JSON: { "passed": true, "score": 85, "cefrVerified": "${body.cefrLevel || 'A1'}", "correctedHr": "...", "strengthsIt": "...", "mistakesIt": ["..."], "examinerVerdictIt": "..." }`;
      const res = await generateGeminiJsonWithFallback({
        apiKey,
        prompt,
        models: SMART_MODELS,
        temperature: 0.35,
        onLog,
      });
      return res.ok ? { ...res.data, modelUsed: res.modelUsed } : { offlineFallback: true, errorInfo: res.errorInfo };
    }
    const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}
Valuta risposta utente. Prompt IT: "${body.promptIt}", Target HR: "${body.targetHr}", Utente: "${body.spokenHr}".
Rispondi SOLO JSON: { "isAcceptable": true, "score": 90, "feedbackIt": "...", "errorTag": null }`;
    const res = await generateGeminiJsonWithFallback({
      apiKey,
      prompt,
      models: FAST_MODELS,
      temperature: 0.3,
      onLog,
    });
    return res.ok ? { ...res.data, modelUsed: res.modelUsed } : { offlineFallback: true, errorInfo: res.errorInfo };
  }

  if (endpoint.includes('/music')) {
    const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}
Consiglia 3 vere canzoni famose croate/serbe/bosniache/montenegrine per: "${body.moodOrTopic}".
Rispondi SOLO JSON: { "songs": [{ "title": "...", "artist": "...", "region": "HR", "level": "A1", "moodLabel": "...", "grammarTopic": "...", "lyricHr": "...", "lyricIt": "...", "grammarNoteIt": "...", "spotifyQuery": "Artista Titolo" }] }`;
    const res = await generateGeminiJsonWithFallback({
      apiKey,
      prompt,
      models: FAST_MODELS,
      temperature: 0.7,
      onLog,
    });
    return res.ok ? { ...res.data, modelUsed: res.modelUsed } : { offlineFallback: true, errorInfo: res.errorInfo };
  }

  return { offlineFallback: true };
}

export async function callCachedAI(
  endpoint,
  payload,
  { useCache = true, ttlMs = 1000 * 60 * 60 * 24 * 7, onLog = null } = {}
) {
  const adaptive = await getAdaptiveContextSnapshot();
  const effectiveKey = await resolveEffectiveClientApiKey();
  let apiServerUrl = process.env.NEXT_PUBLIC_API_BASE_URL || '';

  if (db) {
    const profile = await db.profile.get('main');
    if (profile?.apiServerUrl) {
      apiServerUrl = profile.apiServerUrl.replace(/\/$/, '');
    }
  }

  const cacheKey = hashKey(endpoint, {
    payload,
    cefr: adaptive.cefr,
    regionalMode: adaptive.regionalMode,
  });

  if (useCache && db) {
    const cached = await db.ai_cache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < ttlMs) {
      if (onLog) onLog('⚡ Risposta caricata istantaneamente dalla cache IndexedDB!');
      return { ...cached.response, fromCache: true };
    }
  }

  const body = {
    ...payload,
    adaptiveDirective: adaptive.promptDirective,
    cefr: adaptive.cefr,
    regionalMode: adaptive.regionalMode,
    history: payload.history ? getSlidingWindowHistory(payload.history, 8) : undefined,
  };

  // Whenever a direct client key is present (or inside standalone Android APK!), execute directly via universal REST v1beta!
  if (effectiveKey || (isNativeAndroidApp() && !apiServerUrl)) {
    const directData = await executeDirectClientPrompt(endpoint, body, effectiveKey, onLog);
    if (useCache && db && directData && !directData.offlineFallback && directData.ok !== false) {
      await db.ai_cache.put({ cacheKey, response: directData, createdAt: Date.now() });
    }
    return directData;
  }

  // Web / Vercel Server Route Fallback
  const fullUrl = apiServerUrl ? `${apiServerUrl}${endpoint}` : endpoint;
  try {
    if (onLog) onLog(`🌐 Invio richiesta a ${fullUrl}...`);
    const res = await fetch(fullUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(effectiveKey ? { 'x-gemini-key': effectiveKey } : {}),
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (useCache && db && data && !data.offlineFallback && data.ok !== false) {
      await db.ai_cache.put({
        cacheKey,
        response: data,
        createdAt: Date.now(),
      });
    }
    return data;
  } catch (err) {
    return {
      offlineFallback: true,
      ok: false,
      errorInfo: {
        code: 'NETWORK_ERROR',
        titleIt: 'Connessione al Server AI Fallita',
        detailIt: err?.message || 'Controlla la rete o inserisci una chiave Gemini locale.',
      },
    };
  }
}

/**
 * Full End-to-End AI Podcast Production Pipeline with Granular Stages, Logs & Expressive Multi-Speaker AI Voice!
 */
export async function produceAiPodcastEpisode({
  topicTitle,
  macroCategory = 'attualita_bcs',
  region = 'BCS',
  level = 'A1',
  durationMins = 4,
  tasteDirective = '',
  synthesizeVoice = true,
  onProgress = null,
  onLog = null,
}) {
  const pushLog = (msg) => {
    if (onLog) onLog(`[${new Date().toLocaleTimeString('it-IT')}] ${msg}`);
  };
  const pushProg = (pct, label) => {
    if (onProgress) onProgress(pct, label);
  };

  pushProg(6, 'Verifica chiave Gemini & motore AI...');
  const effectiveKey = await resolveEffectiveClientApiKey();

  if (isNativeAndroidApp() && !effectiveKey) {
    const missingErr = {
      code: 'MISSING_KEY',
      titleIt: 'Chiave API Gemini Mancante nell’APK',
      detailIt:
        'Per generare nuovi Podcast AI e Voci Studio direttamente dal telefono, incolla la tua chiave Gemini (AIzaSy...) nel box rapido qui sotto.',
    };
    pushLog(`❌ ${missingErr.titleIt}`);
    return { ok: false, errorInfo: missingErr };
  }

  pushLog(
    `🎯 Avvio produzione: "${topicTitle}" (${durationMins} min, Livello ${level}, Regione ${region})`
  );
  pushProg(14, 'Scrittura copione bilingue HR/IT + spiegazioni grammaticali...');

  const epRes = await callCachedAI(
    '/api/ai/podcast',
    {
      topicTitle,
      macroCategory,
      region,
      level,
      durationMins,
      tasteDirective,
    },
    {
      useCache: false,
      onLog: pushLog,
    }
  );

  if (!epRes || epRes.ok === false || !Array.isArray(epRes.blocks) || !epRes.blocks.length) {
    const errInfo = epRes?.errorInfo || {
      code: 'PODCAST_SCRIPT_FAILED',
      titleIt: 'Generazione Copione Fallita',
      detailIt: 'Nessun blocco restituito da Gemini. Controlla il log qui sotto.',
    };
    pushLog(`❌ Errore copione: ${errInfo.titleIt} — ${errInfo.detailIt}`);
    return { ok: false, errorInfo: errInfo };
  }

  const episode = {
    ...epRes,
    id: epRes.id || `pod-${Date.now()}`,
    title: epRes.title || topicTitle,
    macroCategory,
    region: epRes.region || region,
    level,
    durationMins,
    saved: true,
    rating: 0,
    hasStudioAudio: false,
    createdAt: new Date().toISOString(),
  };

  const totalSentences = episode.blocks.reduce(
    (acc, b) => acc + (b.sentences?.length || 0),
    0
  );
  pushLog(
    `📝 Copione completato (${episode.blocks.length} blocchi, ${totalSentences} frasi bilingui + ${
      episode.quiz?.length || 0
    } quiz + ${episode.vaultWords?.length || 0} parole Vault)!`
  );
  pushProg(38, 'Copione salvato! Avvio registrazione Voci AI Studio (Marko & Elena)...');

  if (db) {
    await db.podcasts.put(episode);
  }

  let audioRecord = null;
  let voiceWarning = null;

  if (synthesizeVoice) {
    const voiceRes = await synthesizeEpisodeStudioAudio({
      episode,
      apiKey: effectiveKey,
      onLog: pushLog,
      onProgress: pushProg,
    });

    if (voiceRes.ok) {
      episode.hasStudioAudio = true;
      audioRecord = voiceRes.audioRecord;
    } else {
      voiceWarning = voiceRes.errorInfo;
      pushLog(
        `⚠️ Copione pronto, ma sintesi Voce AI Studio non completata: ${
          voiceWarning?.titleIt || 'errore TTS'
        }. Potrai rigenerare l’audio AI con 1 tap!`
      );
    }
  }

  pushProg(100, 'Episodio Podcast pronto all’ascolto!');
  pushLog('🎉 Produzione completata al 100%!');

  return {
    ok: true,
    episode,
    audioRecord,
    voiceWarning,
  };
}
