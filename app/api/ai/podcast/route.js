import { NextResponse } from 'next/server';
import {
  BALKAN_COACH_SYSTEM_PROMPT,
  SMART_MODELS,
  resolveServerApiKey,
  generateGeminiJsonWithFallback,
} from '@/lib/geminiServer';

export function buildPodcastPrompt({
  topicTitle,
  macroCategory,
  region = 'BCS',
  level = 'A1',
  durationMins = 4,
  tasteDirective = '',
  adaptiveDirective = '',
}) {
  const numBlocks =
    durationMins <= 2 ? 2 : durationMins <= 4 ? 3 : durationMins <= 6 ? 4 : durationMins <= 8 ? 5 : 6;
  const sentencesPerBlock = durationMins >= 8 ? 3 : 2;

  const levelRule =
    level === 'A0'
      ? 'Livello ZERO ASSOLUTO (A0): frasi semplici di 5-8 parole con vocabolario base quotidiano e spiegazioni ultra-chiare da zero.'
      : level === 'A1'
      ? 'Livello UFFICIALE A1: frasi chiare e naturali di 7-12 parole, presente, passato base e casi fondamentali spiegati passo passo.'
      : level === 'A2' || level === 'B1'
      ? 'Livello INTERMEDIO (A2/B1): racconto fluido e coinvolgente con passato, futuro, aspetto verbale e ordine dei clitici.'
      : 'Livello AVANZATO NATIVO (B2/C1): ritmo autentico da vero podcast balcanico con idiomi, slang reale e sfumature HR/SRB/BIH/MNE.';

  return `${BALKAN_COACH_SYSTEM_PROMPT}

OBIETTIVO: Genera un episodio PODCAST BILINGUE FULL-IMMERSION (Croato + Italiano + Pause di Spiegazione Grammaticale Parola-per-Parola + Quiz Finale + Parole per il Vault).

TEMA SCELTO: "${topicTitle}" (Macro-area: ${macroCategory}, Focus Regionale: ${region})
DURATA TARGET: ~${durationMins} minuti (${numBlocks} blocchi narrativi, ciascuno composto da ${sentencesPerBlock} frasi seguite da una spiegazione grammaticale dettagliata).
LIVELLO LINGUISTICO: ${levelRule}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}
${tasteDirective}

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
      "coachExplanationIt": "Spiegazione parlata calda e radiofonica parola per parola e grammaticale di questo blocco...",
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

  const apiKey = resolveServerApiKey(request, body.apiKey);
  const prompt = buildPodcastPrompt({
    topicTitle,
    macroCategory,
    region,
    level,
    durationMins,
    tasteDirective,
    adaptiveDirective,
  });

  const result = await generateGeminiJsonWithFallback({
    apiKey,
    prompt,
    models: SMART_MODELS,
    temperature: 0.78,
  });

  if (!result.ok || !Array.isArray(result.data?.blocks) || !result.data.blocks.length) {
    return NextResponse.json(
      {
        ok: false,
        errorInfo:
          result.errorInfo || {
            code: 'INVALID_PODCAST_JSON',
            titleIt: 'Struttura Podcast Incompleta',
            detailIt: 'Riprova a generare l’episodio.',
          },
      },
      { status: 200 }
    );
  }

  const parsed = result.data;
  return NextResponse.json({
    ok: true,
    modelUsed: result.modelUsed,
    id: `pod-${Date.now()}`,
    title: parsed.title || topicTitle,
    macroCategory,
    region: parsed.region || region,
    level,
    durationMins,
    saved: true,
    rating: 0,
    tags: parsed.tags || [macroCategory, region.toLowerCase()],
    blocks: parsed.blocks,
    quiz: parsed.quiz || [],
    vaultWords: parsed.vaultWords || [],
    createdAt: new Date().toISOString(),
  });
}
