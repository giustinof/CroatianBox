import { GoogleGenAI } from '@google/genai';
import { db } from './db';
import { getAdaptiveContextSnapshot, getSlidingWindowHistory } from './adaptiveEngine';
import { isNativeAndroidApp } from './nativeBridge';

function hashKey(prefix, payload) {
  const str = JSON.stringify(payload);
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return `${prefix}:${h}:${str.length}`;
}

function cleanJsonText(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const a = rawText.indexOf('{');
    const b = rawText.lastIndexOf('}');
    if (a !== -1 && b > a) {
      try {
        return JSON.parse(rawText.slice(a, b + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

// Direct Client-Side Gemini Execution for Standalone Android APK (when no external server URL is set)
async function callDirectGeminiInApk(endpoint, body, apiKey) {
  const ai = new GoogleGenAI({ apiKey });

  if (endpoint.includes('/podcast')) {
    const numBlocks =
      (body.durationMins || 4) <= 2 ? 2 : (body.durationMins || 4) <= 5 ? 3 : 5;
    const prompt = `Sei un coach nativo croato/balcanico per un italiano. Genera un episodio podcast bilingue JSON sul tema "${body.topicTitle}" (livello ${body.level || 'A1'}, ${numBlocks} blocchi da 2-3 frasi ciascuno). ${body.adaptiveDirective || ''} ${body.tasteDirective || ''}
Restituisci SOLO JSON con chiavi: title, region, tags (array), blocks (array di { sentences: [{ hr, it }], coachExplanationIt, focusTerms: [{ hr, it, grammarTag }] }), quiz (array di 3 domande { type: "tf"|"mc", questionHr, questionIt, options, correctIndex, explanationIt }), vaultWords (array di 5 { hr, srb, it, grammarTag }).`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.78 },
    });
    const parsed = cleanJsonText(res.text);
    if (parsed?.blocks) {
      return {
        id: `pod-${Date.now()}`,
        macroCategory: body.macroCategory || 'attualita_bcs',
        level: body.level || 'A1',
        durationMins: body.durationMins || 4,
        saved: false,
        rating: 0,
        createdAt: new Date().toISOString(),
        ...parsed,
      };
    }
  }

  if (endpoint.includes('/music')) {
    const prompt = `Consiglia 3 vere canzoni famose croate, serbe, bosniache o montenegrine perfette per imparare la lingua, basate su umore/tema: "${body.moodOrTopic}". Restituisci SOLO JSON: { "songs": [{ "title": "...", "artist": "...", "region": "HR|SRB|BIH|MNE", "level": "A1|A2|B1|B2", "moodLabel": "...", "lyricHr": "verso celebre reale breve o parafrasi fedele", "lyricIt": "traduzione", "grammarNoteIt": "regola grammaticale nel verso", "spotifyQuery": "Artista Titolo" }] }`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.7 },
    });
    return cleanJsonText(res.text) || { songs: [] };
  }

  if (endpoint.includes('/roleplay')) {
    const hist = (body.history || []).map((m) => `${m.role}: ${m.text}`).join('\n');
    const prompt = `Coach croato/BCS senza censure. Contesto: ${body.scenarioPrompt}. ${body.adaptiveDirective}. Storia:\n${hist}\nUtente dice: "${body.userMessage}". Rispondi SOLO JSON: { "replyHr": "...", "replyIt": "...", "localUpgradeHr": "...", "localUpgradeIt": "...", "corrections": ["..."], "regionalTip": "...", "detectedErrorTag": null, "scenarioResolved": false }`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.75 },
    });
    return cleanJsonText(res.text);
  }

  if (endpoint.includes('/drill')) {
    const prompt = `Genera 3 drill orali croati per italiano (${body.adaptiveDirective}). Rispondi SOLO JSON: { "drills": [{ "skillId": "cases_core", "promptIt": "...", "targetHr": "...", "targetSrb": "...", "grammarHint": "..." }] }`;
    const res = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.7 },
    });
    return cleanJsonText(res.text);
  }

  return null;
}

export async function callCachedAI(endpoint, payload, { useCache = true, ttlMs = 1000 * 60 * 60 * 24 * 7 } = {}) {
  const adaptive = await getAdaptiveContextSnapshot();
  let customApiKey = '';
  let apiServerUrl = process.env.NEXT_PUBLIC_API_BASE_URL || '';

  if (db) {
    const profile = await db.profile.get('main');
    customApiKey = profile?.customApiKey || '';
    if (profile?.apiServerUrl) {
      apiServerUrl = profile.apiServerUrl.replace(/\/$/, '');
    }
  }

  const cacheKey = hashKey(endpoint, { payload, cefr: adaptive.cefr, regionalMode: adaptive.regionalMode });

  if (useCache && db) {
    const cached = await db.ai_cache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < ttlMs) {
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

  // If running inside standalone Android APK without a remote server URL, execute directly via Gemini SDK if local key is configured!
  if (isNativeAndroidApp() && !apiServerUrl && customApiKey) {
    try {
      const directData = await callDirectGeminiInApk(endpoint, body, customApiKey);
      if (directData) {
        if (useCache && db) {
          await db.ai_cache.put({ cacheKey, response: directData, createdAt: Date.now() });
        }
        return directData;
      }
    } catch {
      // Fall through to remote/offline fallback
    }
  }

  const fullUrl = apiServerUrl ? `${apiServerUrl}${endpoint}` : endpoint;

  try {
    const res = await fetch(fullUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(customApiKey ? { 'x-gemini-key': customApiKey } : {}),
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (useCache && db && data && !data.offlineFallback && !data.error) {
      await db.ai_cache.put({
        cacheKey,
        response: data,
        createdAt: Date.now(),
      });
    }
    return data;
  } catch {
    return {
      offlineFallback: true,
      missingKey: !customApiKey,
    };
  }
}
