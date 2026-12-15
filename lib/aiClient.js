import { db } from './db';
import { getAdaptiveContextSnapshot, getSlidingWindowHistory } from './adaptiveEngine';

function hashKey(prefix, payload) {
  const str = JSON.stringify(payload);
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return `${prefix}:${h}:${str.length}`;
}

export async function callCachedAI(endpoint, payload, { useCache = true, ttlMs = 1000 * 60 * 60 * 24 * 7 } = {}) {
  const adaptive = await getAdaptiveContextSnapshot();
  let customApiKey = '';
  if (db) {
    const profile = await db.profile.get('main');
    customApiKey = profile?.customApiKey || '';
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

  try {
    const res = await fetch(endpoint, {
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
