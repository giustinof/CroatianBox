import { NextResponse } from 'next/server';
import { BALKAN_COACH_SYSTEM_PROMPT, resolveGeminiClient, safeParseJSON } from '@/lib/geminiServer';

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { targetHr = '', spokenHr = '', promptIt = '' } = body;

  const ai = resolveGeminiClient(request, body.apiKey);
  if (!ai) {
    const exact =
      targetHr.toLowerCase().replace(/[^\p{L}\s]/gu, '').trim() ===
      spokenHr.toLowerCase().replace(/[^\p{L}\s]/gu, '').trim();
    return NextResponse.json({
      isAcceptable: exact || spokenHr.length > Math.max(3, targetHr.length * 0.55),
      score: exact ? 98 : 76,
      feedbackIt: exact
        ? 'Pronuncia e struttura impeccabili! Suoni come un vero local.'
        : `Buon tentativo offline! Confronta con la forma target: "${targetHr}".`,
      errorTag: null,
      offlineFallback: true,
      missingKey: true,
    });
  }

  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

Valuta la risposta orale dell'utente (trascritta via STT, quindi ignora punteggiatura o maiuscole).
Prompt Italiano: "${promptIt}"
Target Croato atteso: "${targetHr}"
Frase pronunciata dall'utente: "${spokenHr}"

Anche se l'utente ha usato sinonimi validi, ordine delle parole flessibile ma grammaticalmente corretto (clitici in 2ª posizione!), accettalo!

Restituisci SOLO JSON valido:
{
  "isAcceptable": true,
  "score": 90,
  "feedbackIt": "Feedback breve, caldo e preciso in italiano (max 2 frasi)",
  "errorTag": "null oppure '#locative_error' | '#genitive_error' | '#instrumental_error' | '#aspect_error' | '#clitic_error' | '#phonetics_error'"
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });
    const parsed = safeParseJSON(response.text, {
      isAcceptable: true,
      score: 82,
      feedbackIt: 'Ottima risposta parlata!',
      errorTag: null,
    });
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({
      isAcceptable: true,
      score: 80,
      feedbackIt: 'Risposta registrata!',
      errorTag: null,
      offlineFallback: true,
    });
  }
}
