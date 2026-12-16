import { NextResponse } from 'next/server';
import { BALKAN_COACH_SYSTEM_PROMPT, resolveGeminiClient, safeParseJSON } from '@/lib/geminiServer';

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

  const ai = resolveGeminiClient(request, body.apiKey);
  if (!ai) {
    return NextResponse.json({
      ...OFFLINE_BONUS,
      offlineFallback: true,
      missingKey: true,
    });
  }

  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}

L'utente sta studiando l'unità: "${unitTitle}".
Genera 1 battuta extra ultra-autentica e vivace per fare shadowing vocale, tarata sulle sue 2 aree grammaticali più deboli.

Restituisci SOLO JSON valido:
{
  "speaker": "Nome personaggio locale + città",
  "hr": "Frase in Croato Ijekavica naturale",
  "srb": "Variante Serba Ekavica",
  "it": "Traduzione italiana",
  "noteIt": "Nota rapida grammaticale e pragmatica in italiano"
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.75,
      },
    });
    const parsed = safeParseJSON(response.text, OFFLINE_BONUS);
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({
      ...OFFLINE_BONUS,
      offlineFallback: true,
    });
  }
}
