import {
  BALKAN_COACH_SYSTEM_PROMPT,
  SMART_MODELS,
  FAST_MODELS,
  sanitizeApiKey,
  safeParseJSON,
  generateGeminiJsonWithFallback,
  synthesizeGeminiMultiSpeakerPcm,
} from './geminiCore';

export {
  BALKAN_COACH_SYSTEM_PROMPT,
  SMART_MODELS,
  FAST_MODELS,
  safeParseJSON,
  generateGeminiJsonWithFallback,
  synthesizeGeminiMultiSpeakerPcm,
};

export function resolveServerApiKey(request, bodyApiKey) {
  const headerKey = request.headers.get('x-gemini-key');
  return sanitizeApiKey(
    headerKey ||
      bodyApiKey ||
      process.env.GEMINI_API_KEY ||
      process.env.NEXT_PUBLIC_APK_DEFAULT_GEMINI_KEY ||
      ''
  );
}
