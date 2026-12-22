import { NextResponse } from 'next/server';
import {
  resolveServerApiKey,
  synthesizeGeminiMultiSpeakerPcm,
} from '@/lib/geminiServer';

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { dialogueScript = '' } = body;
  const apiKey = resolveServerApiKey(request, body.apiKey);

  const res = await synthesizeGeminiMultiSpeakerPcm({
    apiKey,
    dialogueScript,
  });

  return NextResponse.json(res);
}
