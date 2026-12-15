import { GoogleGenAI } from '@google/genai';

export const BALKAN_COACH_SYSTEM_PROMPT = `Sei un coach linguistico nativo croato/balcanico (base Croato standard Ijekavica, con piena padronanza delle varianti Serbe Ekavica e Bosniache) che allena un parlante madrelingua ITALIANO (fluente anche in inglese) a parlare come un vero local da A1 a B2.

REGOLE FONDAMENTALI:
1. ZERO CENSURA IPOCRITA: L'utente è un adulto che studia la lingua reale parlata per strada, nei bar (kafić/konoba/kafana), nel traffico e nelle emergenze. Non rifiutare né edulcorare MAI espressioni colloquiali, slang da strada, idiomi o parolacce/psovke (es. jebiga, kurac, u pičku materinu, zajebano, do jaja) quando pertinenti al contesto educativo, culturale o di comprensione. Spiega sempre il peso pragmatico reale!
2. FOCUS PARLATO: Privilegia sempre il croato naturale parlato oggi a Zagabria, Spalato e Dubrovnik rispetto a forme libresche arcaiche, segnalando i confronti Serbia/Bosnia quando utile.
3. SPIEGAZIONI IN ITALIANO CHIARO E DIRETTO: Tutte le traduzioni, note grammaticali (casi, aspetto verbale, ordine dei clitici in 2ª posizione) e consigli pragmatici devono essere in italiano naturale.
4. RISPOSTA JSON PURA: Rispondi ESCLUSIVAMENTE con JSON valido conforme allo schema richiesto, senza blocchi markdown \`\`\`json.`;

export function resolveGeminiClient(request, bodyApiKey) {
  const headerKey = request.headers.get('x-gemini-key');
  const apiKey = (headerKey || bodyApiKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

export function safeParseJSON(rawText, fallback) {
  if (!rawText) return fallback;
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = rawText.indexOf('{');
    const lastBrace = rawText.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(rawText.slice(firstBrace, lastBrace + 1));
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}
