import { NextResponse } from 'next/server';
import {
  BALKAN_COACH_SYSTEM_PROMPT,
  SMART_MODELS,
  resolveServerApiKey,
  generateGeminiJsonWithFallback,
} from '@/lib/geminiServer';

const OFFLINE_ROLEPLAY_REPLIES = [
  {
    replyHr: 'Razumijem te skroz, prijatelju! Samo polako, objasni mi još malo detaljnije što točno želiš.',
    replyIt: 'Ti capisco benissimo, amico! Con calma, spiegami ancora un po’ più nel dettaglio cosa vuoi esattamente.',
    localUpgradeHr: 'Ma kužim te skroz, stari! Reci mi točno u čemu je stvar.',
    localUpgradeIt: 'Ti capisco al volo, vecchio mio! Dimmi esattamente qual è il punto.',
    corrections: [
      'Ottima struttura comunicativa! Ricorda di tenere i clitici (sam, ti, ga, se) sempre in 2ª posizione.',
    ],
    regionalTip: 'HR: "Kužim te / što točno" · SRB: "Kapiram te / šta tačno" · BIH: "Kontam te".',
    detectedErrorTag: null,
    scenarioResolved: false,
  },
];

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const {
    userMessage = '',
    scenarioPrompt = 'Conversazione libera in un bar sulla riva di Spalato con un amico locale simpatico e diretto.',
    history = [],
    adaptiveDirective = '',
    isSurvival = false,
  } = body;

  const apiKey = resolveServerApiKey(request, body.apiKey);
  const historyLines = (history || [])
    .slice(-8)
    .map((m) => `${m.role === 'model' ? 'LOCAL' : 'UTENTE'}: ${m.text}`)
    .join('\n');

  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}

CONTESTO / PERSONAGGIO:
${scenarioPrompt}
${isSurvival ? 'MODALITÀ SOPRAVVIVENZA: Rimani nel personaggio, ma se l’utente argomenta bene in croato per 2-4 turni, imposta "scenarioResolved": true.' : ''}

CRONOLOGIA RECENTE:
${historyLines || '(Inizio conversazione)'}

MESSAGGIO UTENTE:
"${userMessage}"

Restituisci SOLO JSON valido:
{
  "replyHr": "Risposta naturale nel personaggio in Croato (Ijekavica)",
  "replyIt": "Traduzione italiana fedele",
  "localUpgradeHr": "Come un vero madrelingua croato avrebbe formulato la frase dell'utente",
  "localUpgradeIt": "Sfumatura in italiano dell'upgrade local",
  "corrections": ["Massimo 2 correzioni mirate sui casi/aspetto/clitici in italiano"],
  "regionalTip": "Confronto rapido HR vs SRB vs BIH/MNE",
  "detectedErrorTag": "Uno tra '#locative_error', '#genitive_error', '#instrumental_error', '#accusative_error', '#aspect_error', '#clitic_error', '#phonetics_error' oppure null",
  "scenarioResolved": false
}`;

  const result = await generateGeminiJsonWithFallback({
    apiKey,
    prompt,
    models: SMART_MODELS,
    temperature: 0.75,
  });

  if (!result.ok) {
    return NextResponse.json({
      ...OFFLINE_ROLEPLAY_REPLIES[0],
      offlineFallback: true,
      missingKey: result.errorInfo?.code === 'MISSING_KEY',
      errorInfo: result.errorInfo,
    });
  }

  return NextResponse.json({
    ...result.data,
    modelUsed: result.modelUsed,
  });
}
