import { NextResponse } from 'next/server';
import {
  BALKAN_COACH_SYSTEM_PROMPT,
  SMART_MODELS,
  FAST_MODELS,
  resolveServerApiKey,
  generateGeminiJsonWithFallback,
} from '@/lib/geminiServer';

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const {
    targetHr = '',
    spokenHr = '',
    promptIt = '',
    examMode = false,
    cefrLevel = 'A1',
    userComposition = '',
  } = body;

  const apiKey = resolveServerApiKey(request, body.apiKey);

  // Official Croaticum CEFR Certification Exam Writing/Speaking Examiner Mode!
  if (examMode) {
    const examPrompt = `${BALKAN_COACH_SYSTEM_PROMPT}

SEI ESAMINATORE UFFICIALE DI CERTIFICAZIONE CROATICUM (Università di Zagabria) per il livello ${cefrLevel}.
Consegna dell'esame: "${promptIt}"
Testo/Risposta prodotta dal candidato:
"${userComposition || spokenHr}"

Valuta con rigore ufficiale su scala 0-100 verificando:
1. Completezza comunicativa rispetto alla traccia ${cefrLevel}
2. Correttezza morfologica (casi, accordi di genere, desinenze verbali)
3. Sintassi e ordine dei clitici in 2ª posizione
4. Ortografia (č, ć, đ, š, ž, ije/je) e lessico

Restituisci SOLO JSON valido:
{
  "passed": true,
  "score": 85,
  "cefrVerified": "${cefrLevel}",
  "correctedHr": "Versione del testo dell'utente corretta in croato impeccabile",
  "strengthsIt": "Cosa ha fatto bene il candidato",
  "mistakesIt": ["Errore 1 spiegato chiaramente", "Errore 2 spiegato chiaramente"],
  "examinerVerdictIt": "Giudizio finale dell'esaminatore Croaticum"
}`;

    const examRes = await generateGeminiJsonWithFallback({
      apiKey,
      prompt: examPrompt,
      models: SMART_MODELS,
      temperature: 0.35,
    });

    if (!examRes.ok) {
      const words = (userComposition || spokenHr || '').trim().split(/\s+/).filter(Boolean).length;
      const fallbackScore = Math.min(88, Math.max(40, words * 3));
      return NextResponse.json({
        passed: fallbackScore >= 60,
        score: fallbackScore,
        cefrVerified: cefrLevel,
        correctedHr: userComposition || spokenHr,
        strengthsIt: `Hai scritto ${words} parole pertinenti alla traccia.`,
        mistakesIt: ['Attiva la chiave Gemini per la correzione riga per riga dell’esaminatore AI.'],
        examinerVerdictIt:
          fallbackScore >= 60
            ? 'Idoneo (Valutazione locale offline).'
            : 'Testo troppo breve per superare la soglia minima dell’esame.',
        offlineFallback: true,
        errorInfo: examRes.errorInfo,
      });
    }

    return NextResponse.json({ ...examRes.data, modelUsed: examRes.modelUsed });
  }

  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

Valuta la risposta dell'utente.
Prompt Italiano: "${promptIt}"
Target Croato atteso: "${targetHr}"
Frase prodotta dall'utente: "${spokenHr}"

Restituisci SOLO JSON valido:
{
  "isAcceptable": true,
  "score": 90,
  "feedbackIt": "Feedback breve e preciso in italiano (max 2 frasi)",
  "errorTag": null
}`;

  const result = await generateGeminiJsonWithFallback({
    apiKey,
    prompt,
    models: FAST_MODELS,
    temperature: 0.3,
  });

  if (!result.ok) {
    const exact =
      targetHr.toLowerCase().replace(/[^\p{L}\s]/gu, '').trim() ===
      spokenHr.toLowerCase().replace(/[^\p{L}\s]/gu, '').trim();
    return NextResponse.json({
      isAcceptable: exact || spokenHr.length > Math.max(3, targetHr.length * 0.55),
      score: exact ? 98 : 76,
      feedbackIt: exact
        ? 'Struttura impeccabile!'
        : `Confronta con la forma target: "${targetHr}".`,
      errorTag: null,
      offlineFallback: true,
      errorInfo: result.errorInfo,
    });
  }

  return NextResponse.json({ ...result.data, modelUsed: result.modelUsed });
}
