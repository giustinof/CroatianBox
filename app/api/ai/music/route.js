import { NextResponse } from 'next/server';
import {
  BALKAN_COACH_SYSTEM_PROMPT,
  FAST_MODELS,
  resolveServerApiKey,
  generateGeminiJsonWithFallback,
} from '@/lib/geminiServer';
import { BALKAN_SONGS_CATALOG } from '@/lib/musicData';

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const {
    moodOrTopic = 'Canzoni estive dalmate per imparare il presente e il passato',
    adaptiveDirective = '',
  } = body;

  const apiKey = resolveServerApiKey(request, body.apiKey);
  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO UTENTE:
${adaptiveDirective}

L'utente chiede consigli musicali full-immersion (Croazia, Serbia, Bosnia, Montenegro) per questo mood o argomento grammaticale:
"${moodOrTopic}"

Consiglia 3 VERE canzoni celebri del panorama croato / ex-Yu / balcanico. Per ciascuna cita 1 breve verso chiave (max 10 parole) per spiegare una regola grammaticale reale.

Restituisci SOLO JSON valido:
{
  "songs": [
    {
      "id": "ai-song-1",
      "title": "Titolo reale canzone",
      "artist": "Artista reale",
      "region": "HR | SRB | BIH | MNE",
      "level": "A1 | A2 | B1 | B2",
      "moodLabel": "Etichetta breve mood",
      "grammarTopic": "Regola grammaticale allenata",
      "lyricHr": "Breve verso iconico (max 10 parole)",
      "lyricIt": "Traduzione italiana del verso",
      "grammarNoteIt": "Spiegazione grammaticale chiara per italiano",
      "spotifyQuery": "Artista Titolo"
    }
  ]
}`;

  const result = await generateGeminiJsonWithFallback({
    apiKey,
    prompt,
    models: FAST_MODELS,
    temperature: 0.7,
  });

  if (!result.ok || !Array.isArray(result.data?.songs)) {
    return NextResponse.json({
      songs: BALKAN_SONGS_CATALOG.slice(0, 3),
      offlineFallback: true,
      errorInfo: result.errorInfo,
    });
  }

  return NextResponse.json({
    songs: result.data.songs,
    modelUsed: result.modelUsed,
  });
}
