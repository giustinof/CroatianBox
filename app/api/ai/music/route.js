import { NextResponse } from 'next/server';
import { BALKAN_COACH_SYSTEM_PROMPT, resolveGeminiClient, safeParseJSON } from '@/lib/geminiServer';
import { BALKAN_SONGS_CATALOG } from '@/lib/musicData';

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { moodOrTopic = 'Canzoni estive dalmate per imparare il presente e il passato', adaptiveDirective = '' } = body;

  const ai = resolveGeminiClient(request, body.apiKey);
  if (!ai) {
    return NextResponse.json({
      songs: BALKAN_SONGS_CATALOG.slice(0, 3),
      offlineFallback: true,
      missingKey: true,
    });
  }

  const prompt = `${BALKAN_COACH_SYSTEM_PROMPT}

PROFILO UTENTE:
${adaptiveDirective}

L'utente chiede consigli musicali full-immersion (Croazia, Serbia, Bosnia, Montenegro) per questo mood o argomento grammaticale:
"${moodOrTopic}"

Consiglia 3 VERE canzoni celebri e autentiche del panorama croato / ex-Yu / balcanico moderno o classico. Per ciascuna cita 1 breve verso chiave (massimo 10 parole) per spiegare una regola grammaticale o espressione colloquiale reale.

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

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    });
    const parsed = safeParseJSON(response.text, { songs: BALKAN_SONGS_CATALOG.slice(0, 3) });
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({
      songs: BALKAN_SONGS_CATALOG.slice(0, 3),
      offlineFallback: true,
    });
  }
}
