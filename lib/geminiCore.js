// Universal Gemini REST v1beta Engine (Works identically in Next.js Server Routes, Browser PWA, and Android Capacitor APK WebView!)
// Zero Node-stream incompatibilities, automatic model fallback chain, and rich Italian diagnostic classification.

export const SMART_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
];

export const FAST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-latest',
];

export const BALKAN_COACH_SYSTEM_PROMPT = `Sei un professore universitario di Croaticum (Università di Zagabria) e coach linguistico nativo croato/balcanico (base Croato standard Ijekavica, con piena padronanza delle varianti Serbe Ekavica, Bosniache e Montenegrine) che allena un parlante madrelingua ITALIANO a raggiungere la padronanza nativa (da A0, certificazione ufficiale A1-B2, fino a C1/Nativo).

REGOLE FONDAMENTALI:
1. ZERO CENSURA IPOCRITA: L'utente è un adulto che studia la lingua reale. Non rifiutare né edulcorare MAI espressioni colloquiali, slang da strada, idiomi o psovke quando pertinenti al contesto educativo o di comprensione. Spiega sempre il peso pragmatico reale!
2. RIGORE GRAMMATICALE + PARLATO AUTENTICO: Insegna sia le forme standard richieste agli esami ufficiali di certificazione (Croaticum A1/A2/B1/B2) sia il parlato vivo quotidiano di Zagabria, Spalato, Dubrovnik, Sarajevo, Belgrado e Kotor.
3. SPIEGAZIONI IN ITALIANO CHIARO E PRECISO: Indica sempre caso, preposizione, aspetto verbale (imperfettivo/perfettivo) e ordine dei clitici in 2ª posizione.
4. RISPOSTA JSON PURA: Rispondi ESCLUSIVAMENTE con JSON valido conforme allo schema richiesto, senza blocchi markdown.`;

export function sanitizeApiKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim();
}

export function safeParseJSON(rawText, fallback = null) {
  if (!rawText) return fallback;
  const cleaned = String(rawText)
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

export function classifyGeminiError(status, rawMessage = '') {
  const msg = String(rawMessage || '');
  if (!status && /failed to fetch|network|load failed/i.test(msg)) {
    return {
      code: 'NETWORK_ERROR',
      titleIt: 'Connessione Internet Assente o Bloccata',
      detailIt:
        'Impossibile contattare generativelanguage.googleapis.com. Verifica Wi-Fi / 5G sul dispositivo.',
      raw: msg,
    };
  }
  if (status === 400 || status === 401 || status === 403 || /api_key_invalid|api key not valid|permission_denied/i.test(msg)) {
    return {
      code: 'INVALID_KEY',
      titleIt: 'Chiave API Gemini Mancante o Non Valida (HTTP ' + (status || 403) + ')',
      detailIt:
        'Controlla di aver incollato correttamente la chiave AIzaSy... su Impostazioni (senza spazi o virgolette) e che sia attiva su Google AI Studio.',
      raw: msg,
    };
  }
  if (status === 429 || /resource_exhausted|quota|rate limit/i.test(msg)) {
    return {
      code: 'QUOTA_EXCEEDED',
      titleIt: 'Limite Richieste / Crediti Gemini Raggiunto (HTTP 429)',
      detailIt:
        'Hai raggiunto il limite gratuito RPM/giornaliero o esaurito i crediti del piano Gemini. Attendi ~60 secondi e riprova.',
      raw: msg,
    };
  }
  if (status === 404 || /not found|no longer available/i.test(msg)) {
    return {
      code: 'MODEL_NOT_FOUND',
      titleIt: 'Modello AI Aggiornato / Non Disponibile (HTTP 404)',
      detailIt: 'Il modello richiesto non è attivo su questa chiave: passaggio automatico al modello successivo.',
      raw: msg,
    };
  }
  if (status === 503 || status === 500 || /overloaded|unavailable/i.test(msg)) {
    return {
      code: 'SERVER_BUSY',
      titleIt: 'Server Gemini Temporaneamente Sovraccarico (HTTP ' + (status || 503) + ')',
      detailIt: 'I server Google AI sono molto carichi in questo istante. Riprova tra pochi secondi.',
      raw: msg,
    };
  }
  return {
    code: 'UNKNOWN_AI_ERROR',
    titleIt: `Errore Gemini AI${status ? ` (HTTP ${status})` : ''}`,
    detailIt: msg.slice(0, 220) || 'Errore imprevisto durante la generazione.',
    raw: msg,
  };
}

/**
 * Calls Gemini generateContent over pure universal REST fetch with automatic model fallback chain & live logging.
 */
export async function generateGeminiJsonWithFallback({
  apiKey,
  prompt,
  models = SMART_MODELS,
  temperature = 0.72,
  onLog = null,
}) {
  const cleanKey = sanitizeApiKey(apiKey);
  if (!cleanKey) {
    const errInfo = {
      code: 'MISSING_KEY',
      titleIt: 'Chiave API Gemini Non Configurata',
      detailIt:
        'Inserisci la tua chiave Gemini (AIzaSy...) in Impostazioni o nel box rapido per attivare tutte le funzioni AI.',
      raw: 'Missing GEMINI_API_KEY',
    };
    if (onLog) onLog(`❌ ${errInfo.titleIt}`);
    return { ok: false, data: null, errorInfo: errInfo, modelUsed: null };
  }

  let lastErrorInfo = null;

  for (const modelName of models) {
    const t0 = Date.now();
    if (onLog) onLog(`🚀 Chiamata AI a ${modelName}...`);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': cleanKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature,
            },
          }),
        }
      );

      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        const apiMsg = payload?.error?.message || JSON.stringify(payload);
        lastErrorInfo = classifyGeminiError(res.status, apiMsg);
        if (onLog) {
          onLog(`⚠️ ${modelName} ha risposto HTTP ${res.status} in ${elapsed}s: ${lastErrorInfo.titleIt}`);
        }
        // If key is invalid or quota exhausted globally (401/403), don't spam other models unnecessarily unless 404/503/429 per-model
        if (res.status === 401 || res.status === 403 || /api key not valid/i.test(apiMsg)) {
          break;
        }
        continue;
      }

      const rawText =
        payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      const parsed = safeParseJSON(rawText, null);

      if (!parsed) {
        lastErrorInfo = {
          code: 'JSON_PARSE_ERROR',
          titleIt: 'Risposta AI Non Valida (JSON)',
          detailIt: 'Il modello ha restituito testo non strutturato, riprovo col modello successivo...',
          raw: rawText.slice(0, 200),
        };
        if (onLog) onLog(`⚠️ Output JSON incompleto da ${modelName}, provo fallback...`);
        continue;
      }

      if (onLog) onLog(`✅ Risposta ricevuta da ${modelName} in ${elapsed}s!`);
      return {
        ok: true,
        data: parsed,
        modelUsed: modelName,
        latencyMs: Date.now() - t0,
        errorInfo: null,
      };
    } catch (netErr) {
      lastErrorInfo = classifyGeminiError(0, netErr?.message || String(netErr));
      if (onLog) onLog(`❌ Errore di rete su ${modelName}: ${lastErrorInfo.detailIt}`);
      break;
    }
  }

  return {
    ok: false,
    data: null,
    modelUsed: null,
    errorInfo:
      lastErrorInfo ||
      classifyGeminiError(500, 'Tutti i modelli della catena di fallback hanno fallito.'),
  };
}

/**
 * Calls Gemini Multi-Speaker Expressive AI TTS (Marko = Orus, Elena = Aoede) returning Base64 24kHz 16-bit PCM!
 */
export async function synthesizeGeminiMultiSpeakerPcm({
  apiKey,
  dialogueScript,
  onLog = null,
}) {
  const cleanKey = sanitizeApiKey(apiKey);
  if (!cleanKey) {
    return {
      ok: false,
      pcmBase64: null,
      errorInfo: classifyGeminiError(403, 'Missing GEMINI_API_KEY'),
    };
  }

  const t0 = Date.now();
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: dialogueScript }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: 'Marko',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Orus' } },
                  },
                  {
                    speaker: 'Elena',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } },
                  },
                ],
              },
            },
          },
        }),
      }
    );

    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    const payload = await res.json().catch(() => ({}));

    if (!res.ok) {
      const apiMsg = payload?.error?.message || JSON.stringify(payload);
      const errInfo = classifyGeminiError(res.status, apiMsg);
      if (onLog) onLog(`⚠️ Voce AI Multi-Speaker HTTP ${res.status} (${elapsed}s): ${errInfo.titleIt}`);

      // Fallback to single-speaker gemini-3.8-flash-lite-tts if preview-tts hits quota/busy!
      if (onLog) onLog(`🔄 Tentativo fallback voce AI rapida (gemini-3.8-flash-lite-tts)...`);
      const fbRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': cleanKey,
          },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: dialogueScript
                      .replace(/^Marko:\s*/gm, '')
                      .replace(/^Elena:\s*/gm, ''),
                  },
                ],
              },
            ],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } },
              },
            },
          }),
        }
      );
      const fbJson = await fbRes.json().catch(() => ({}));
      const fbInline = fbJson?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (fbRes.ok && fbInline?.data) {
        if (onLog) onLog(`✅ Voce AI fallback generata con successo!`);
        return {
          ok: true,
          pcmBase64: fbInline.data,
          mimeType: fbInline.mimeType || 'audio/L16;codec=pcm;rate=24000',
          modelUsed: 'gemini-3.8-flash-lite-tts',
        };
      }

      return { ok: false, pcmBase64: null, errorInfo: errInfo };
    }

    const inline = payload?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) {
      return {
        ok: false,
        pcmBase64: null,
        errorInfo: classifyGeminiError(500, 'Nessun dato audio restituito dal modello TTS.'),
      };
    }

    if (onLog) onLog(`🎙️ Blocco audio AI registrato in ${elapsed}s!`);
    return {
      ok: true,
      pcmBase64: inline.data,
      mimeType: inline.mimeType || 'audio/L16;codec=pcm;rate=24000',
      modelUsed: 'gemini-2.5-flash-preview-tts',
    };
  } catch (err) {
    return {
      ok: false,
      pcmBase64: null,
      errorInfo: classifyGeminiError(0, err?.message || String(err)),
    };
  }
}
