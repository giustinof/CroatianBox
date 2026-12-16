import { NextResponse } from 'next/server';
import { BALKAN_COACH_SYSTEM_PROMPT, resolveGeminiClient, safeParseJSON } from '@/lib/geminiServer';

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
  {
    replyHr: 'Dobro kažeš! Vidim da se stvarno trudiš govoriti hrvatski, svaka ti čast. Kako ćemo to sad riješiti?',
    replyIt: 'Dici bene! Vedo che ti impegni davvero a parlare croato, tanto di cappello. Come la risolviamo adesso?',
    localUpgradeHr: 'Svaka čast, buraz, pričaš skroz solidno! Ajmo to riješiti odmah.',
    localUpgradeIt: 'Complimenti bro, parli proprio bene! Risolviamola subito.',
    corrections: [
      'Usa il perfettivo "riješiti" (risolvere del tutto) invece dell’imperfettivo "rješavati" quando vuoi chiudere il problema ora.',
    ],
    regionalTip: 'HR: "Riješiti" (Ijekavica) · SRB: "Rešiti" (Ekavica).',
    detectedErrorTag: null,
    scenarioResolved: false,
  },
  {
    replyHr: 'Ajde dobro, uvjerio si me! Nema problema ovaj put, sve smo dogovorili. Sretno dalje!',
    replyIt: 'Dai va bene, mi hai convinto! Nessun problema per questa volta, siamo d’accordo su tutto. Buona fortuna!',
    localUpgradeHr: 'Ma ajde, sve pet, riješeno! Uživaj i samo polako!',
    localUpgradeIt: 'Ma dai, tutto perfetto (5/5), risolto! Goditela e con calma!',
    corrections: [
      'Missione gestita con sicurezza! Hai mantenuto il tono giusto da vero local.',
    ],
    regionalTip: '"Sve pet!" (Tutto cinque = 5/5, voto massimo a scuola nei Balcani) = "Tutto perfetto!".',
    detectedErrorTag: null,
    scenarioResolved: true,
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

  const ai = resolveGeminiClient(request, body.apiKey);

  if (!ai) {
    const turnIdx = Math.min(OFFLINE_ROLEPLAY_REPLIES.length - 1, Math.floor((history.length || 0) / 2));
    return NextResponse.json({
      ...OFFLINE_ROLEPLAY_REPLIES[turnIdx],
      offlineFallback: true,
      missingKey: true,
    });
  }

  const historyLines = (history || [])
    .slice(-8)
    .map((m) => `${m.role === 'model' ? 'LOCAL' : 'UTENTE'}: ${m.text}`)
    .join('\n');

  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO ADATTIVO UTENTE:
${adaptiveDirective}

CONTESTO / PERSONAGGIO:
${scenarioPrompt}
${isSurvival ? 'MODALITÀ SOPRAVVIVENZA HARDCORE: Rimani nel personaggio ad alta pressione, ma se l’utente argomenta bene in croato per 2-4 turni, imposta "scenarioResolved": true.' : ''}

CRONOLOGIA RECENTE (ultimi 8 turni):
${historyLines || '(Inizio conversazione)'}

MESSAGGIO ATTUALE DELL'UTENTE (pronunciato a voce tramite microfono):
"${userMessage}"

Restituisci SOLO un oggetto JSON con queste chiavi esatte:
{
  "replyHr": "La tua risposta naturale nel personaggio in Croato (Ijekavica)",
  "replyIt": "Traduzione italiana fedele della tua risposta",
  "localUpgradeHr": "Come un vero local madrelingua avrebbe formulato la frase dell'utente in modo ancora più naturale/idiomatico",
  "localUpgradeIt": "Traduzione/sfumatura in italiano dell'upgrade local",
  "corrections": ["Massimo 2 correzioni mirate sui casi/aspetto/clitici dell'utente in italiano (o complimenti se corretto)"],
  "regionalTip": "Confronto rapido HR vs SRB vs BIH su una parola o struttura usata in questo scambio",
  "detectedErrorTag": "Uno tra '#locative_error', '#genitive_error', '#instrumental_error', '#accusative_error', '#aspect_error', '#clitic_error', '#phonetics_error' oppure null se non ci sono errori gravi",
  "scenarioResolved": false
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.75,
      },
    });

    const parsed = safeParseJSON(response.text, OFFLINE_ROLEPLAY_REPLIES[0]);
    return NextResponse.json(parsed);
  } catch (err) {
    return NextResponse.json({
      ...OFFLINE_ROLEPLAY_REPLIES[0],
      offlineFallback: true,
      errorNote: err.message,
    });
  }
}
