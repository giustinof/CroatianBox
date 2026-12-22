// Expressive Multi-Speaker AI Podcast Studio Engine
// Converts Gemini 2.5 Multi-Speaker 24kHz 16-bit PCM audio chunks into a seamless HD WAV Blob
// with exact block-by-block timestamps, persisted offline in IndexedDB (db.podcast_audio).

import { db } from './db';
import { isNativeAndroidApp } from './nativeBridge';
import { synthesizeGeminiMultiSpeakerPcm } from './geminiCore';

function base64ToUint8Array(base64) {
  const binary = typeof atob !== 'undefined' ? atob(base64) : Buffer.from(base64, 'base64').toString('binary');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Concatenates multiple raw 16-bit mono 24kHz PCM Uint8Arrays (with 0.55s natural radio breath between blocks)
 * into a single crystal-clear RIFF WAV Blob + exact block time ranges!
 */
export function buildWavFromPcmBlocks(pcmByteArrays, sampleRate = 24000) {
  const bytesPerSample = 2; // 16-bit PCM
  const pauseSamples = Math.floor(sampleRate * 0.55);
  const pauseBytes = pauseSamples * bytesPerSample;

  let totalDataBytes = 0;
  const blockRanges = [];
  let cursorSec = 0;

  pcmByteArrays.forEach((arr, idx) => {
    const evenLen = arr.byteLength - (arr.byteLength % 2);
    const durSec = evenLen / (sampleRate * bytesPerSample);
    const startSec = +cursorSec.toFixed(2);
    const endSec = +(cursorSec + durSec).toFixed(2);
    blockRanges.push({ blockIndex: idx, startSec, endSec });

    totalDataBytes += evenLen;
    cursorSec += durSec;
    if (idx < pcmByteArrays.length - 1) {
      totalDataBytes += pauseBytes;
      cursorSec += pauseSamples / sampleRate;
    }
  });

  const wavBuffer = new ArrayBuffer(44 + totalDataBytes);
  const view = new DataView(wavBuffer);
  const outBytes = new Uint8Array(wavBuffer);

  const writeAscii = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + totalDataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format = 1
  view.setUint16(22, 1, true); // Mono = 1 channel
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // Byte rate
  view.setUint16(32, bytesPerSample, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(36, 'data');
  view.setUint32(40, totalDataBytes, true);

  let writeOffset = 44;
  pcmByteArrays.forEach((arr, idx) => {
    const evenLen = arr.byteLength - (arr.byteLength % 2);
    outBytes.set(arr.subarray(0, evenLen), writeOffset);
    writeOffset += evenLen;
    if (idx < pcmByteArrays.length - 1) {
      // Zero-filled silence pause between blocks
      writeOffset += pauseBytes;
    }
  });

  const wavBlob = new Blob([wavBuffer], { type: 'audio/wav' });
  return {
    wavBlob,
    totalDurationSec: Math.max(1, Math.round(cursorSec)),
    blockRanges,
  };
}

/**
 * Formats a narrative block into an expressive, warm two-speaker radio script for Marko (Croatian) & Elena (Italian Coach).
 */
export function buildExpressiveBlockRadioScript(block, blockIdx, totalBlocks, episodeTitle) {
  const lines = [];
  lines.push(
    'Interpretate questo podcast radiofonico bilingue con voci calde, espressive, sorridenti, dinamiche e naturali (ZERO monotonia robotica!). Marko parla il croato con accento nativo autentico, ritmo chiaro ed espressivo; Elena traduce e spiega la grammatica in italiano come una conduttrice brillante e coinvolgente.'
  );
  lines.push('');

  if (blockIdx === 0 && episodeTitle) {
    lines.push(`Elena: Benvenuti su CroatianBox Podcast! Oggi parliamo di: ${episodeTitle}. Ascoltiamo Marko!`);
  }

  (block.sentences || []).forEach((s) => {
    lines.push(`Marko: ${s.hr}`);
    lines.push(`Elena: ${s.it}`);
    lines.push(`Marko: ${s.hr}`);
  });

  if (block.coachExplanationIt) {
    lines.push(`Elena: ${block.coachExplanationIt}`);
  }

  if (blockIdx === totalBlocks - 1) {
    lines.push('Marko: Svaka čast! Vidimo se u sljedećoj epizodi, bok!');
    lines.push('Elena: Alla prossima puntata, e ora mettiti alla prova col quiz qui sotto!');
  }

  return lines.join('\n');
}

export async function getCachedPodcastAudio(episodeId) {
  if (!db || !episodeId) return null;
  try {
    return await db.podcast_audio.get(episodeId);
  } catch {
    return null;
  }
}

/**
 * Synthesizes full expressive Multi-Speaker AI Studio Audio for an entire Podcast Episode,
 * reporting granular progress & diagnostic logs, and caching the HD WAV Blob in IndexedDB!
 */
export async function synthesizeEpisodeStudioAudio({
  episode,
  apiKey,
  onLog = null,
  onProgress = null,
}) {
  if (!episode || !Array.isArray(episode.blocks) || !episode.blocks.length) {
    return { ok: false, errorInfo: { titleIt: 'Episodio privo di blocchi da sintetizzare.' } };
  }

  const totalBlocks = episode.blocks.length;
  const pcmArrays = [];

  for (let i = 0; i < totalBlocks; i++) {
    const block = episode.blocks[i];
    const script = buildExpressiveBlockRadioScript(
      block,
      i,
      totalBlocks,
      episode.title
    );

    if (onLog) {
      onLog(`🎙️ Registrazione Voci AI Studio (Marko & Elena) — Blocco ${i + 1}/${totalBlocks}...`);
    }
    if (onProgress) {
      const pct = Math.round(42 + ((i + 0.2) / totalBlocks) * 50);
      onProgress(pct, `Sintesi Voce AI Blocco ${i + 1}/${totalBlocks}...`);
    }

    let ttsRes;
    if (isNativeAndroidApp() || apiKey) {
      ttsRes = await synthesizeGeminiMultiSpeakerPcm({
        apiKey,
        dialogueScript: script,
        onLog,
      });
    } else {
      try {
        const resp = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dialogueScript: script }),
        });
        ttsRes = await resp.json();
      } catch (e) {
        ttsRes = {
          ok: false,
          errorInfo: { titleIt: 'Errore rete verso /api/ai/tts', detailIt: e.message },
        };
      }
    }

    if (!ttsRes?.ok || !ttsRes?.pcmBase64) {
      return {
        ok: false,
        errorInfo: ttsRes?.errorInfo || {
          code: 'TTS_FAILED',
          titleIt: `Sintesi Voce AI interrotta al blocco ${i + 1}/${totalBlocks}`,
          detailIt: 'Puoi comunque ascoltare l’episodio o riprovare tra pochi secondi.',
        },
      };
    }

    pcmArrays.push(base64ToUint8Array(ttsRes.pcmBase64));

    if (onProgress) {
      const pct = Math.round(42 + ((i + 1) / totalBlocks) * 50);
      onProgress(pct, `Blocco ${i + 1}/${totalBlocks} registrato ✓`);
    }
  }

  if (onLog) onLog('🎚️ Montaggio traccia unica WAV Studio 24kHz HD...');
  const { wavBlob, totalDurationSec, blockRanges } = buildWavFromPcmBlocks(pcmArrays, 24000);

  const record = {
    episodeId: episode.id,
    wavBlob,
    totalDurationSec,
    blockRanges,
    sizeBytes: wavBlob.size,
    createdAt: new Date().toISOString(),
  };

  if (db) {
    await db.podcast_audio.put(record);
    await db.podcasts.update(episode.id, { hasStudioAudio: true });
  }

  if (onLog) {
    onLog(
      `✅ Audio AI Studio pronto (${totalDurationSec}s, ${(wavBlob.size / (1024 * 1024)).toFixed(
        1
      )} MB salvati offline)!`
    );
  }

  return {
    ok: true,
    audioRecord: record,
  };
}
