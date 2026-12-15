import { db } from './db';

export const SKILL_TAG_TO_CATEGORY = {
  '#phonetics_error': 'phonetics',
  '#c_cc_confusion': 'phonetics',
  '#syllabic_r': 'phonetics',
  '#genitive_error': 'cases_core',
  '#locative_error': 'cases_core',
  '#instrumental_error': 'cases_core',
  '#dative_error': 'cases_core',
  '#vocative_error': 'cases_core',
  '#accusative_error': 'cases_core',
  '#cases_error': 'cases_core',
  '#aspect_error': 'verbal_aspect',
  '#clitic_error': 'clitic_order',
  '#regional_error': 'regional_flex',
};

export async function recordSkillOutcome({ skillId, isCorrect, tag = null, missedPhrase = null }) {
  if (!db) return null;
  const resolvedSkill =
    skillId || (tag && SKILL_TAG_TO_CATEGORY[tag]) || 'cases_core';

  const metric = await db.skill_metrics.get(resolvedSkill);
  if (metric) {
    const attempts = (metric.attempts || 0) + 1;
    const errorCount = isCorrect ? metric.errorCount || 0 : (metric.errorCount || 0) + 1;
    const delta = isCorrect ? 3 : -5;
    const score = Math.max(10, Math.min(100, Math.round((metric.score || 50) + delta)));

    await db.skill_metrics.update(resolvedSkill, {
      score,
      attempts,
      errorCount,
      lastTag: tag || metric.lastTag || '',
      updatedAt: new Date().toISOString(),
    });
  }

  if (!isCorrect && missedPhrase) {
    await db.mistake_log.add({
      skillId: resolvedSkill,
      tag: tag || `#${resolvedSkill}_error`,
      phrase: missedPhrase,
      timestamp: Date.now(),
    });
  }

  // Update rolling accuracy in profile
  const profile = await db.profile.get('main');
  if (profile) {
    const prev = profile.rollingAccuracy ?? 75;
    const currentVal = isCorrect ? 100 : 0;
    const rollingAccuracy = Math.round(prev * 0.85 + currentVal * 0.15);
    const adaptiveRate =
      rollingAccuracy < 65 ? 0.8 : rollingAccuracy > 85 ? 1.1 : 1.0;

    await db.profile.update('main', {
      rollingAccuracy,
      speechRate: adaptiveRate,
    });
  }
}

export async function getAdaptiveContextSnapshot() {
  if (!db) {
    return {
      cefr: 'A1',
      regionalMode: 'HR',
      rollingAccuracy: 78,
      recommendedRate: 1.0,
      weakestSkills: ['cases_core', 'clitic_order'],
      recentMistakes: [],
      promptDirective:
        'User is an Italian speaker learning Croatian (Ijekavica) with BCS awareness.',
    };
  }

  const profile = (await db.profile.get('main')) || {
    cefr: 'A1',
    regionalMode: 'HR',
    rollingAccuracy: 78,
  };
  const metrics = await db.skill_metrics.toArray();
  const sorted = [...metrics].sort((a, b) => a.score - b.score);
  const weakestTwo = sorted.slice(0, 2);

  const recentMistakesRaw = await db.mistake_log
    .orderBy('timestamp')
    .reverse()
    .limit(6)
    .toArray();
  const recentMistakes = [...new Set(recentMistakesRaw.map((m) => m.phrase))].slice(0, 4);

  const rollingAccuracy = profile.rollingAccuracy ?? 78;
  const recommendedRate =
    rollingAccuracy < 65 ? 0.8 : rollingAccuracy > 85 ? 1.1 : 1.0;

  const complexityNote =
    rollingAccuracy < 65
      ? 'Keep sentences shorter, high-clarity, and reinforce core endings.'
      : rollingAccuracy > 85
      ? 'Use natural fast-paced street contractions, idioms, and authentic Balkan flow.'
      : 'Use natural conversational sentences appropriate for the CEFR level.';

  const weakLabels = weakestTwo
    .map((w) => `${w.label} (score ${w.score}/100, errors: ${w.errorCount || 0})`)
    .join(' and ');

  const mistakeNote =
    recentMistakes.length > 0
      ? ` Recently missed phrases to recycle naturally: "${recentMistakes.join('", "')}".`
      : '';

  const promptDirective = `User native language: Italian (fluent English). Current CEFR: ${profile.cefr}. Regional mode: ${profile.regionalMode}. Rolling accuracy: ${rollingAccuracy}%. Weakest 2 skills: ${weakLabels} — weight ~60% of grammatical patterns toward these weak areas.${mistakeNote} ${complexityNote}`;

  return {
    cefr: profile.cefr,
    regionalMode: profile.regionalMode,
    rollingAccuracy,
    recommendedRate,
    weakestSkills: weakestTwo,
    allMetrics: metrics,
    recentMistakes,
    promptDirective,
  };
}

export function getSlidingWindowHistory(messages = [], maxTurns = 8) {
  if (!Array.isArray(messages)) return [];
  return messages.slice(-maxTurns).map((m) => ({
    role: m.role === 'assistant' || m.role === 'model' ? 'model' : 'user',
    text: m.text || m.hr || '',
  }));
}
