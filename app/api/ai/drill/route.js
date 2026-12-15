import { NextResponse } from 'next/server';
import { BALKAN_COACH_SYSTEM_PROMPT, resolveGeminiClient, safeParseJSON } from '@/lib/geminiServer';

const OFFLINE_DRILLS = [
  {
    skillId: 'cases_core',
    promptIt: 'Dì ad alta voce: "Sono a Dubrovnik con gli amici senza macchina"',
    targetHr: 'U Dubrovniku sam s prijateljima bez auta',
    targetSrb: 'U Dubrovniku sam sa prijateljima bez kola',
    grammarHint: 'u + Locativo (-u), s + Strumentale plurale (-ima), bez + Genitivo (-a)',
  },
  {
    skillId: 'clitic_order',
    promptIt: 'Dì ad alta voce: "Io te l’ho detto ieri, capisci?"',
    targetHr: 'Ja sam ti to jučer rekao, kužiš?',
    targetSrb: 'Ja sam ti to juče rekao, kapiraš?',
    grammarHint: 'Catena clitica in 2ª posizione: sam -> ti -> to',
  },
  {
    skillId: 'verbal_aspect',
    promptIt: 'Dì ad alta voce: "Finisco il caffè e paghiamo subito con la carta"',
    targetHr: 'Samo da popijem kavu i odmah plaćamo karticom',
    targetSrb: 'Samo da popijem kafu i odmah plaćamo karticom',
    grammarHint: 'popijem = Perfettivo (finire di bere) + karticom = Strumentale mezzo (senza s!)',
  },
];

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { adaptiveDirective = '', focusSkill = 'cases_core' } = body;

  const ai = resolveGeminiClient(request, body.apiKey);
  if (!ai) {
    return NextResponse.json({
      drills: OFFLINE_DRILLS,
      offlineFallback: true,
      missingKey: true,
    });
  }

  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}
Focus principale richiesto: ${focusSkill}

Genera 3 drill orali rapidi (Zero scrittura: l'utente legge il prompt italiano e deve pronunciare la frase croata al microfono). Concentra il 60%+ sulle 2 competenze più deboli dell'utente.

Restituisci SOLO JSON valido:
{
  "drills": [
    {
      "skillId": "phonetics | cases_core | verbal_aspect | clitic_order | regional_flex",
      "promptIt": "Frase in italiano da dire a voce in croato",
      "targetHr": "Frase naturale in Croato Ijekavica",
      "targetSrb": "Equivalente Serbo/Bosniaco",
      "grammarHint": "Spiegazione lampo in 1 riga del caso/clitico/aspetto usato"
    }
  ]
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    });
    const parsed = safeParseJSON(response.text, { drills: OFFLINE_DRILLS });
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({
      drills: OFFLINE_DRILLS,
      offlineFallback: true,
    });
  }
}
