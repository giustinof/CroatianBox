import { NextResponse } from 'next/server';
import {
  BALKAN_COACH_SYSTEM_PROMPT,
  FAST_MODELS,
  resolveServerApiKey,
  generateGeminiJsonWithFallback,
} from '@/lib/geminiServer';

const OFFLINE_DRILLS = [
  {
    skillId: 'cases_core',
    promptIt: 'Traduci: "Sono a Dubrovnik con gli amici senza macchina"',
    targetHr: 'U Dubrovniku sam s prijateljima bez auta',
    targetSrb: 'U Dubrovniku sam sa prijateljima bez kola',
    grammarHint: 'u + Locativo (-u), s + Strumentale plurale (-ima), bez + Genitivo (-a)',
  },
  {
    skillId: 'clitic_order',
    promptIt: 'Traduci: "Io te l’ho detto ieri, capisci?"',
    targetHr: 'Ja sam ti to jučer rekao, kužiš?',
    targetSrb: 'Ja sam ti to juče rekao, kapiraš?',
    grammarHint: 'Catena clitica in 2ª posizione: sam -> ti -> to',
  },
  {
    skillId: 'verbal_aspect',
    promptIt: 'Traduci: "Finisco il caffè e paghiamo subito con la carta"',
    targetHr: 'Samo da popijem kavu i odmah plaćamo karticom',
    targetSrb: 'Samo da popijem kafu i odmah plaćamo karticom',
    grammarHint: 'popijem = Perfettivo (finire di bere) + karticom = Strumentale mezzo (senza s!)',
  },
];

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { adaptiveDirective = '', focusSkill = 'cases_core', topicTitle = '', count = 4 } = body;

  const apiKey = resolveServerApiKey(request, body.apiKey);
  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}
Focus richiesto: ${topicTitle || focusSkill}

Genera ${Math.min(8, Math.max(3, Number(count) || 4))} esercizi/drill croati (utilizzabili sia a voce sia scritti) con spiegazione grammaticale chirurgica per italiani.

Restituisci SOLO JSON valido:
{
  "drills": [
    {
      "skillId": "phonetics | cases_core | verbal_aspect | clitic_order | regional_flex",
      "promptIt": "Frase in italiano da tradurre in croato",
      "targetHr": "Frase naturale in Croato Ijekavica",
      "targetSrb": "Equivalente Serbo/Bosniaco",
      "grammarHint": "Spiegazione precisa del caso/clitico/aspetto usato"
    }
  ]
}`;

  const result = await generateGeminiJsonWithFallback({
    apiKey,
    prompt,
    models: FAST_MODELS,
    temperature: 0.72,
  });

  if (!result.ok || !Array.isArray(result.data?.drills)) {
    return NextResponse.json({
      drills: OFFLINE_DRILLS,
      offlineFallback: true,
      errorInfo: result.errorInfo,
    });
  }

  return NextResponse.json({
    drills: result.data.drills,
    modelUsed: result.modelUsed,
  });
}
