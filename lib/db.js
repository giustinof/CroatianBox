import Dexie from 'dexie';
import {
  CURRICULUM_UNITS,
  SURVIVAL_SCENARIOS,
  SLANG_ENTRIES,
  INITIAL_VAULT_WORDS,
  INITIAL_SKILL_METRICS,
} from './seedData';
import { ZERO_TO_A1_UNITS, EASY_SURVIVAL_SCENARIOS } from './zeroToA1Data';
import { getMega270Units } from './megaCurriculumA2C1';
import {
  EXTRA_EASY_SURVIVAL_SCENARIOS,
  EXTRA_HARDCORE_SURVIVAL_SCENARIOS,
  EXTRA_SLANG_ENTRIES,
} from './megaExpansionData';
import { SEEDED_PODCAST_EPISODES, DEFAULT_TASTE_PROFILE } from './podcastData';
import {
  syncXiaomiNativeWidget,
  isNativeAndroidApp,
  saveNativeSilentAutoBackup,
  readNativeAutoBackupFromDevice,
} from './nativeBridge';

export function getAllCurriculumUnits() {
  return getMega270Units();
}

export function getAllSurvivalScenarios() {
  const easy = [...EASY_SURVIVAL_SCENARIOS, ...EXTRA_EASY_SURVIVAL_SCENARIOS].map((s) => ({
    ...s,
    mode: 'easy',
  }));
  const hardcore = [...SURVIVAL_SCENARIOS, ...EXTRA_HARDCORE_SURVIVAL_SCENARIOS].map((s) => ({
    ...s,
    mode: 'hardcore',
  }));
  return [...easy, ...hardcore];
}

export function getAllSlangEntries() {
  return [...SLANG_ENTRIES, ...EXTRA_SLANG_ENTRIES];
}

export class CroatianBoxDB extends Dexie {
  constructor() {
    super('CroatianBoxDB');
    this.version(1).stores({
      profile: 'id',
      units: 'id, phase, order, cefr, unlocked, completed',
      skill_metrics: 'id, score, errorCount, attempts',
      vault: '++id, hr, it, category, mastery, nextReview, createdAt',
      slang: 'id, category, intensity, hr',
      survival_scenarios: 'id, difficulty, completedCount',
      roleplay_sessions: '++id, scenarioTitle, createdAt, updatedAt',
      daily_activity: 'date, xp, readingMins, roleplayMins, drillMins',
      ai_cache: 'cacheKey, createdAt',
      mistake_log: '++id, skillId, phrase, timestamp',
    });
    this.version(2).stores({
      profile: 'id',
      units: 'id, phase, order, cefr, unlocked, completed',
      skill_metrics: 'id, score, errorCount, attempts',
      vault: '++id, hr, it, category, mastery, nextReview, createdAt',
      slang: 'id, category, intensity, hr',
      survival_scenarios: 'id, mode, difficulty, completedCount',
      roleplay_sessions: '++id, scenarioTitle, createdAt, updatedAt',
      daily_activity: 'date, xp, readingMins, roleplayMins, drillMins',
      ai_cache: 'cacheKey, createdAt',
      mistake_log: '++id, skillId, phrase, timestamp',
    });
    this.version(3).stores({
      profile: 'id',
      units: 'id, phase, order, cefr, unlocked, completed',
      skill_metrics: 'id, score, errorCount, attempts',
      vault: '++id, hr, it, category, mastery, nextReview, createdAt',
      slang: 'id, category, intensity, hr',
      survival_scenarios: 'id, mode, difficulty, completedCount',
      roleplay_sessions: '++id, scenarioTitle, createdAt, updatedAt',
      daily_activity: 'date, xp, readingMins, roleplayMins, drillMins',
      ai_cache: 'cacheKey, createdAt',
      mistake_log: '++id, skillId, phrase, timestamp',
      podcasts: 'id, macroCategory, level, durationMins, saved, rating, createdAt',
      podcast_taste: 'id',
      saved_songs: 'id, mood, level, region',
    });
    this.version(4).stores({
      profile: 'id',
      units: 'id, phase, order, cefr, unlocked, completed',
      skill_metrics: 'id, score, errorCount, attempts',
      vault: '++id, hr, it, category, mastery, nextReview, createdAt',
      slang: 'id, category, intensity, hr',
      survival_scenarios: 'id, mode, difficulty, completedCount',
      roleplay_sessions: '++id, scenarioTitle, createdAt, updatedAt',
      daily_activity: 'date, xp, readingMins, roleplayMins, drillMins',
      ai_cache: 'cacheKey, createdAt',
      mistake_log: '++id, skillId, phrase, timestamp',
      podcasts: 'id, macroCategory, level, durationMins, saved, rating, createdAt',
      podcast_audio: 'episodeId, createdAt',
      podcast_taste: 'id',
      saved_songs: 'id, mood, level, region',
    });
  }
}

export const db = typeof window !== 'undefined' ? new CroatianBoxDB() : null;

export function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function ensureSeeded() {
  if (!db) return;

  const CURRENT_SEED_VERSION = 5;
  let existingProfile = await db.profile.get('main');

  if (!existingProfile) {
    // Before seeding a blank profile on a fresh APK install, check if an Auto-Backup exists in Download/CroatianBox!
    if (isNativeAndroidApp()) {
      const autoSaved = await readNativeAutoBackupFromDevice();
      if (autoSaved?.found && autoSaved.json) {
        try {
          await importDatabaseJSON(autoSaved.json);
          const restoredProfile = await db.profile.get('main');
          if (restoredProfile) {
            existingProfile = restoredProfile;
          }
        } catch {
          // Ignore malformed backup and proceed with fresh seed
        }
      }
    }
  }

  if (!existingProfile) {
    const today = getTodayKey();
    await db.profile.put({
      id: 'main',
      name: 'Italiano in Adriatico',
      xp: 0,
      gems: 150,
      hearts: 5,
      streak: 1,
      lastActiveDate: today,
      cefr: 'A0',
      regionalMode: 'HR',
      darkMode: false,
      soundEnabled: true,
      speechRate: 0.9,
      rollingAccuracy: 80,
      customApiKey: '',
      apiServerUrl: '',
      notificationsEnabled: false,
      dailyReminderTime: '19:00',
      seedVersion: CURRENT_SEED_VERSION,
      createdAt: new Date().toISOString(),
    });
  } else if ((existingProfile.seedVersion || 1) < CURRENT_SEED_VERSION) {
    await db.profile.update('main', {
      seedVersion: CURRENT_SEED_VERSION,
      gems: existingProfile.gems ?? 150,
      hearts: existingProfile.hearts ?? 5,
    });
  }

  const allUnits = getAllCurriculumUnits();
  const currentUnitCount = await db.units.count();
  if (currentUnitCount !== allUnits.length || (existingProfile?.seedVersion || 1) < CURRENT_SEED_VERSION) {
    const existingUnits = await db.units.toArray();
    const existingMap = new Map(existingUnits.map((u) => [u.id, u]));
    // Preserve completed count gracefully if migrating from 26 legacy units to 270 mega units
    const legacyCompletedCount = existingUnits.filter((u) => u.completed).length;
    await db.units.clear();
    const mergedUnits = allUnits.map((u, idx) => {
      const prev = existingMap.get(u.id);
      if (prev) {
        return {
          ...u,
          completed: Boolean(prev.completed),
          unlocked: Boolean(prev.unlocked || u.unlocked),
        };
      }
      return {
        ...u,
        unlocked: Boolean(u.unlocked || idx <= legacyCompletedCount + 3),
      };
    });
    await db.units.bulkPut(mergedUnits);
  }

  const skillCount = await db.skill_metrics.count();
  if (skillCount === 0) {
    await db.skill_metrics.bulkPut(INITIAL_SKILL_METRICS);
  }

  const allScenarios = getAllSurvivalScenarios();
  const survivalCount = await db.survival_scenarios.count();
  if (survivalCount < allScenarios.length) {
    const existingSc = await db.survival_scenarios.toArray();
    const scMap = new Map(existingSc.map((s) => [s.id, s]));
    await db.survival_scenarios.bulkPut(
      allScenarios.map((s) => ({
        ...s,
        completedCount: scMap.get(s.id)?.completedCount || 0,
      }))
    );
  }

  const allSlang = getAllSlangEntries();
  const slangCount = await db.slang.count();
  if (slangCount < allSlang.length) {
    await db.slang.bulkPut(allSlang);
  }

  const vaultCount = await db.vault.count();
  if (vaultCount === 0) {
    const now = Date.now();
    await db.vault.bulkAdd(
      INITIAL_VAULT_WORDS.map((w, idx) => ({
        ...w,
        mastery: w.mastery ?? 1,
        efactor: 2.5,
        interval: 1,
        repetitions: 0,
        nextReview: now - idx * 1000,
        createdAt: new Date().toISOString(),
      }))
    );
  }

  // Seed Podcast Episodes & Personalized Feed Taste Profile
  const podcastCount = await db.podcasts.count();
  if (podcastCount === 0) {
    await db.podcasts.bulkPut(SEEDED_PODCAST_EPISODES);
  }

  const existingTaste = await db.podcast_taste.get('main');
  if (!existingTaste) {
    await db.podcast_taste.put(DEFAULT_TASTE_PROFILE);
  }

  const today = getTodayKey();
  const todayRec = await db.daily_activity.get(today);
  if (!todayRec) {
    await db.daily_activity.put({
      date: today,
      xp: 0,
      readingMins: 0,
      roleplayMins: 0,
      drillMins: 0,
    });
  }
}

export async function recordActivity({
  xp = 0,
  gems = 5,
  readingMins = 0,
  roleplayMins = 0,
  drillMins = 0,
}) {
  if (!db) return;
  const today = getTodayKey();
  const existing = (await db.daily_activity.get(today)) || {
    date: today,
    xp: 0,
    readingMins: 0,
    roleplayMins: 0,
    drillMins: 0,
  };

  const updatedToday = {
    date: today,
    xp: existing.xp + xp,
    readingMins: Math.min(120, existing.readingMins + readingMins),
    roleplayMins: Math.min(120, existing.roleplayMins + roleplayMins),
    drillMins: Math.min(120, existing.drillMins + drillMins),
  };
  await db.daily_activity.put(updatedToday);

  const profile = await db.profile.get('main');
  if (!profile) return;

  let newStreak = profile.streak || 1;
  if (profile.lastActiveDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
      yesterday.getDate()
    ).padStart(2, '0')}`;
    if (profile.lastActiveDate === yKey) {
      newStreak += 1;
    } else {
      newStreak = 1;
    }
  }

  const totalXp = (profile.xp || 0) + xp;
  const totalGems = (profile.gems ?? 150) + gems;
  const cefr =
    totalXp >= 11000
      ? 'C1'
      : totalXp >= 6800
      ? 'B2'
      : totalXp >= 3800
      ? 'B1'
      : totalXp >= 1800
      ? 'A2'
      : totalXp >= 500
      ? 'A1'
      : 'A0';

  await db.profile.update('main', {
    xp: totalXp,
    gems: totalGems,
    streak: newStreak,
    lastActiveDate: today,
    cefr,
  });

  // Push live update to Proprietary Native Xiaomi Home Screen Widget if running in APK!
  const todayMins = Math.round(
    updatedToday.readingMins + updatedToday.roleplayMins + updatedToday.drillMins
  );
  syncXiaomiNativeWidget({
    streak: newStreak,
    xp: totalXp,
    todayMins,
    cefr,
    mood: todayMins >= 5 ? 'sunglasses' : 'happy',
    quote:
      todayMins >= 5
        ? 'Svaka čast! La tua serie oggi è salva!'
        : 'Fai altri 2 minuti per blindare la fiamma!',
  });

  // Automatically mirror progress to public Android Downloads/CroatianBox/croatianbox-autobackup-latest.json!
  if (isNativeAndroidApp()) {
    exportDatabaseJSON()
      .then((json) => {
        if (json) saveNativeSilentAutoBackup(json);
      })
      .catch(() => {});
  }
}

export async function addWordToVault(wordObj) {
  if (!db) return false;
  const existing = await db.vault.where('hr').equalsIgnoreCase(wordObj.hr.trim()).first();
  if (existing) return 'exists';

  await db.vault.add({
    hr: wordObj.hr.trim(),
    srb: wordObj.srb || wordObj.hr.trim(),
    bih: wordObj.bih || wordObj.hr.trim(),
    it: wordObj.it || '',
    grammarTag: wordObj.grammarTag || 'Podcast / Base',
    category: wordObj.category || 'Podcast',
    example: wordObj.example || '',
    mastery: 1,
    efactor: 2.5,
    interval: 1,
    repetitions: 0,
    nextReview: Date.now(),
    createdAt: new Date().toISOString(),
  });
  return 'added';
}

export async function bulkAddToVault(items = []) {
  if (!db || !Array.isArray(items)) return 0;
  let addedCount = 0;
  for (const w of items) {
    if (!w?.hr) continue;
    const res = await addWordToVault(w);
    if (res === 'added') addedCount += 1;
  }
  return addedCount;
}

export async function reviewVaultCard(id, quality) {
  if (!db) return;
  const card = await db.vault.get(id);
  if (!card) return;

  let { repetitions = 0, interval = 1, efactor = 2.5, mastery = 1 } = card;

  if (quality < 3) {
    repetitions = 0;
    interval = 1;
    mastery = Math.max(0, mastery - 1);
  } else {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 3;
    } else {
      interval = Math.round(interval * efactor);
    }
    repetitions += 1;
    mastery = Math.min(5, mastery + (quality === 5 ? 1 : 0.5));
  }

  efactor = Math.max(1.3, efactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  const nextReview = Date.now() + interval * 24 * 60 * 60 * 1000;

  await db.vault.update(id, {
    repetitions,
    interval,
    efactor,
    mastery: Math.round(mastery),
    nextReview,
  });
}

export async function exportDatabaseJSON() {
  if (!db) return null;
  const payload = {
    app: 'CroatianBox',
    version: 3,
    exportedAt: new Date().toISOString(),
    profile: await db.profile.toArray(),
    units: await db.units.toArray(),
    skill_metrics: await db.skill_metrics.toArray(),
    vault: await db.vault.toArray(),
    survival_scenarios: await db.survival_scenarios.toArray(),
    roleplay_sessions: await db.roleplay_sessions.toArray(),
    daily_activity: await db.daily_activity.toArray(),
    mistake_log: await db.mistake_log.toArray(),
    podcasts: await db.podcasts.toArray(),
    podcast_taste: await db.podcast_taste.toArray(),
  };
  return JSON.stringify(payload, null, 2);
}

export async function importDatabaseJSON(jsonString) {
  if (!db) throw new Error('Database non disponibile');
  const parsed = JSON.parse(jsonString);
  if (parsed.app !== 'CroatianBox') {
    throw new Error('File di backup CroatianBox non valido.');
  }

  await db.transaction(
    'rw',
    [
      db.profile,
      db.units,
      db.skill_metrics,
      db.vault,
      db.survival_scenarios,
      db.roleplay_sessions,
      db.daily_activity,
      db.mistake_log,
      db.podcasts,
      db.podcast_taste,
    ],
    async () => {
      if (Array.isArray(parsed.profile)) {
        await db.profile.clear();
        await db.profile.bulkPut(parsed.profile.map((p) => ({ ...p, customApiKey: p.customApiKey || '' })));
      }
      if (Array.isArray(parsed.units)) {
        // Merge imported completion/unlock state onto the full 270-unit curriculum so old backups never shrink the 270 lessons!
        const allMegaUnits = getAllCurriculumUnits();
        const importedMap = new Map(parsed.units.map((u) => [u.id, u]));
        const legacyDoneCount = parsed.units.filter((u) => u.completed).length;
        await db.units.clear();
        const merged = allMegaUnits.map((u, idx) => {
          const imp = importedMap.get(u.id);
          if (imp) {
            return {
              ...u,
              completed: Boolean(imp.completed),
              unlocked: Boolean(imp.unlocked || u.unlocked),
            };
          }
          return {
            ...u,
            unlocked: Boolean(u.unlocked || idx <= legacyDoneCount + 3),
          };
        });
        await db.units.bulkPut(merged);
      }
      if (Array.isArray(parsed.skill_metrics)) {
        await db.skill_metrics.clear();
        await db.skill_metrics.bulkPut(parsed.skill_metrics);
      }
      if (Array.isArray(parsed.vault)) {
        await db.vault.clear();
        await db.vault.bulkPut(parsed.vault);
      }
      if (Array.isArray(parsed.survival_scenarios)) {
        await db.survival_scenarios.clear();
        await db.survival_scenarios.bulkPut(parsed.survival_scenarios);
      }
      if (Array.isArray(parsed.roleplay_sessions)) {
        await db.roleplay_sessions.clear();
        await db.roleplay_sessions.bulkPut(parsed.roleplay_sessions);
      }
      if (Array.isArray(parsed.daily_activity)) {
        await db.daily_activity.clear();
        await db.daily_activity.bulkPut(parsed.daily_activity);
      }
      if (Array.isArray(parsed.mistake_log)) {
        await db.mistake_log.clear();
        await db.mistake_log.bulkPut(parsed.mistake_log);
      }
      if (Array.isArray(parsed.podcasts)) {
        await db.podcasts.clear();
        await db.podcasts.bulkPut(parsed.podcasts);
      }
      if (Array.isArray(parsed.podcast_taste)) {
        await db.podcast_taste.clear();
        await db.podcast_taste.bulkPut(parsed.podcast_taste);
      }
    }
  );
  return true;
}
