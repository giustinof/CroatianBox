import { NextResponse } from 'next/server';
import { BALKAN_COACH_SYSTEM_PROMPT, resolveGeminiClient, safeParseJSON } from '@/lib/geminiServer';
import { SEEDED_PODCAST_EPISODES } from '@/lib/podcastData';

export function buildPodcastPrompt({
  topicTitle,
  macroCategory,
  region = 'BCS',
  level = 'A1',
  durationMins = 4,
  tasteDirective = '',
  adaptiveDirective = '',
}) {
  // Scale block & sentence density accurately to requested duration (2 to 10 minutes of bilingual audio + grammar breakdowns)
  const numBlocks =
    durationMins <= 2 ? 2 : durationMins <= 4 ? 3 : durationMins <= 6 ? 4 : durationMins <= 8 ? 5 : 6;
  const sentencesPerBlock = durationMins >= 8 ? 3 : 2;

  const levelRule =
    level === 'A0'
      ? 'Livello ZERO ASSOLUTO (A0): frasi semplicissime di 5-8 parole con il vocabolario base quotidiano, spiegazioni ultra-chiare da zero.'
      : level === 'A1'
      ? 'Livello FACILE (A1): frasi chiare e naturali di 7-11 parole, presente e casi base spiegati passo passo.'
      : level === 'A2' || level === 'B1'
      ? 'Livello INTERMEDIO (A2/B1): racconto fluido e coinvolgente con passato, futuro, aspetto verbale e ordine dei clitici.'
      : 'Livello AVANZATO NATIVO (B2): ritmo autentico da podcast locale con espressioni idiomatiche, slang reale e sfumature regionali HR/SRB/BIH/MNE.';

  return `${BALKAN_COACH_SYSTEM_PROMPT}

OBIETTIVO: Genera un episodio PODCAST BILINGUE FULL-IMMERSION (Croato + Italiano + Pause di Spiegazione Grammaticale Parola-per-Parola + Quiz Finale + Parole per il Vault).

TEMA SCELTO: "${topicTitle}" (Macro-area: ${macroCategory}, Focus Regionale: ${region})
DURATA TARGET: ~${durationMins} minuti (${numBlocks} blocchi narrativi, ciascuno composto da ${sentencesPerBlock} frasi seguite da una spiegazione grammaticale dettagliata).
LIVELLO LINGUISTICO: ${levelRule}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}
${tasteDirective}

STRUTTURA OBBLIGATORIA:
1. Ogni blocco contiene ${sentencesPerBlock} frasi avvincenti sul tema, ognuna con "hr" (Croato Ijekavica naturale; se il tema riguarda Serbia/Bosnia/Montenegro cita anche le parole locali autentiche!) e "it" (traduzione italiana naturale).
2. Subito dopo le frasi di ogni blocco, inserisci "coachExplanationIt": un commento parlato caldo e chiarissimo in italiano che spiega PAROLA PER PAROLA i mattoncini chiave appena sentiti e TUTTE le regole grammaticali apparse (quale caso è stato usato e perché, preposizione, aspetto verbale imperfettivo/perfettivo, posizione del clitico, eventuale differenza HR/SRB/BIH/MNE).
3. Alla fine dell'episodio genera 3 domande di comprensione ("quiz"): alterna Vero/Falso ("tf") e Risposta Multipla ("mc"), formulando ogni domanda SIA in Croato ("questionHr") SIA in Italiano ("questionIt")!
4. Estrai 5-6 parole o forme grammaticali utilissime dall'episodio in "vaultWords" così l'utente può salvarle nel suo Vault SM-2.

Restituisci SOLO JSON valido con questo schema esatto:
{
  "title": "Titolo accattivante dell'episodio",
  "region": "HR | SRB | BIH | MNE | BCS",
  "tags": ["tag1", "tag2", "tag3"],
  "blocks": [
    {
      "sentences": [
        { "hr": "Frase in croato...", "it": "Traduzione italiana..." }
      ],
      "coachExplanationIt": "Spiegazione parlata parola per parola e grammaticale di questo blocco...",
      "focusTerms": [
        { "hr": "forma croata", "it": "significato", "grammarTag": "Caso / Regola" }
      ]
    }
  ],
  "quiz": [
    {
      "type": "tf",
      "questionHr": "Domanda in croato...",
      "questionIt": "Domanda in italiano...",
      "options": ["Točno (Vero)", "Netočno (Falso)"],
      "correctIndex": 0,
      "explanationIt": "Spiegazione in italiano..."
    },
    {
      "type": "mc",
      "questionHr": "Domanda multipla in croato...",
      "questionIt": "Domanda multipla in italiano...",
      "options": ["Opzione A", "Opzione B", "Opzione C"],
      "correctIndex": 0,
      "explanationIt": "Spiegazione in italiano..."
    }
  ],
  "vaultWords": [
    { "hr": "espressione croata", "srb": "variante serba/bosniaca", "it": "traduzione italiana", "grammarTag": "Caso / Aspetto / Slang" }
  ]
}`;
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const {
    topicTitle = 'Vita quotidiana, caffè e mare tra Croazia, Serbia, Bosnia e Montenegro',
    macroCategory = 'attualita_bcs',
    region = 'BCS',
    level = 'A1',
    durationMins = 4,
    tasteDirective = '',
    adaptiveDirective = '',
  } = body;

  const ai = resolveGeminiClient(request, body.apiKey);

  if (!ai) {
    const fallback =
      level === 'A0' ? SEEDED_PODCAST_EPISODES[0] : SEEDED_PODCAST_EPISODES[1];
    return NextResponse.json({
      ...fallback,
      id: `pod-offline-${Date.now()}`,
      title: `${topicTitle} (Modalità Offline)`,
      macroCategory,
      level,
      durationMins,
      offlineFallback: true,
      missingKey: true,
    });
  }

  const prompt = buildPodcastPrompt({
    topicTitle,
    macroCategory,
    region,
    level,
    durationMins,
    tasteDirective,
    adaptiveDirective,
  });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.78,
      },
    });

    const parsed = safeParseJSON(response.text, null);
    if (!parsed || !Array.isArray(parsed.blocks) || !parsed.blocks.length) {
      throw new Error('Formato podcast incompleto');
    }

    return NextResponse.json({
      id: `pod-${Date.now()}`,
      title: parsed.title || topicTitle,
      macroCategory,
      region: parsed.region || region,
      level,
      durationMins,
      saved: false,
      rating: 0,
      tags: parsed.tags || [macroCategory, region.toLowerCase()],
      blocks: parsed.blocks,
      quiz: parsed.quiz || [],
      vaultWords: parsed.vaultWords || [],
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({
      ...SEEDED_PODCAST_EPISODES[1],
      id: `pod-fallback-${Date.now()}`,
      offlineFallback: true,
      errorNote: err.message,
    });
  }
}
