import { NextResponse } from 'next/server';
import {
  BALKAN_COACH_SYSTEM_PROMPT,
  FAST_MODELS,
  resolveServerApiKey,
  generateGeminiJsonWithFallback,
} from '@/lib/geminiServer';

const OFFLINE_BONUS = {
  speaker: 'Dubro (Bonus Street Line)',
  hr: 'Stari moj, kad svladaš padeže i klitike, cijeli Jadran je tvoj!',
  srb: 'Brate moj, kad savladaš padeže i enklitike, ceo Balkan je tvoj!',
  it: 'Vecchio mio, quando padroneggi i casi e i clitici, tutto l’Adriatico è tuo!',
  noteIt: 'Slang positivo croato ("Stari moj") + Genitivo/Accusativo naturale.',
};

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { unitTitle = 'Conversazione Adriatica', adaptiveDirective = '' } = body;

  const apiKey = resolveServerApiKey(request, body.apiKey);
  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}

L'utente sta studiando l'unità: "${unitTitle}".
Genera 1 battuta extra autentica e vivace per fare pratica, tarata sull'argomento dell'unità e sulle sue aree più deboli.

Restituisci SOLO JSON valido:
{
  "speaker": "Nome personaggio locale + città",
  "hr": "Frase in Croato Ijekavica naturale",
  "srb": "Variante Serba Ekavica",
  "it": "Traduzione italiana",
  "noteIt": "Nota rapida grammaticale e pragmatica in italiano"
}`;

  const result = await generateGeminiJsonWithFallback({
    apiKey,
    prompt,
    models: FAST_MODELS,
    temperature: 0.75,
  });

  if (!result.ok) {
    return NextResponse.json({
      ...OFFLINE_BONUS,
      offlineFallback: true,
      errorInfo: result.errorInfo,
    });
  }

  return NextResponse.json({
    ...result.data,
    modelUsed: result.modelUsed,
  });
}
