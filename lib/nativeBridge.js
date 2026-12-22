// Native Android APK Bridge for Xiaomi 17T Pro (HyperOS):
// - Native Croatian/Italian TTS (works with screen OFF)
// - Spotify-Style MediaSession Dynamic Island & Lockscreen Player
// - High-DPI Blue Dubro Home Screen Streak Widget
// - Native Heads-Up Dubro Notifications, AlarmManager & Pinned Streak Bar

export function isNativeAndroidApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === 'function' &&
      window.Capacitor.isNativePlatform()
  );
}

function getNativePlugin() {
  if (!isNativeAndroidApp()) return null;
  return window.Capacitor?.Plugins?.CroatianBoxNative || null;
}

export function isWebNotificationSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof window.Notification !== 'undefined'
  );
}

export async function requestNativePushPermission() {
  const plugin = getNativePlugin();
  if (!plugin?.requestPushPermission) return false;
  try {
    const res = await plugin.requestPushPermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function syncNativeStatusBarTheme(darkMode = false) {
  const plugin = getNativePlugin();
  if (!plugin?.setStatusBarTheme) return false;
  try {
    await plugin.setStatusBarTheme({ darkMode: Boolean(darkMode) });
    return true;
  } catch {
    return false;
  }
}

export async function speakNativeTts(text, { lang = 'hr-HR', rate = 1.0 } = {}) {
  const plugin = getNativePlugin();
  if (!plugin?.speakTts || !text) return false;
  try {
    await plugin.speakTts({
      text: String(text),
      lang,
      rate: Number(rate) || 1.0,
    });
    return true;
  } catch {
    return false;
  }
}

export async function stopNativeTts() {
  const plugin = getNativePlugin();
  if (!plugin?.stopTts) return false;
  try {
    await plugin.stopTts();
    return true;
  } catch {
    return false;
  }
}

export async function syncXiaomiNativeWidget({
  streak = 1,
  xp = 0,
  todayMins = 0,
  cefr = 'A0',
  mood = 'happy',
  quote = 'Dobar dan! Facciamo 1 lezione rapida?',
} = {}) {
  const plugin = getNativePlugin();
  if (!plugin?.updateStreakWidget) return false;
  try {
    await plugin.updateStreakWidget({
      streak: Number(streak) || 1,
      xp: Number(xp) || 0,
      todayMins: Number(todayMins) || 0,
      cefr: String(cefr || 'A0'),
      mood: String(mood || 'happy'),
      quote: String(quote || 'Dobar dan! Facciamo 1 lezione rapida?'),
    });
    return true;
  } catch {
    return false;
  }
}

export async function updateXiaomiDynamicIsland({
  title = 'CroatianBox Podcast',
  subtitle = 'Dubro Coach · Croato + Italiano',
  progress = 0,
  maxProgress = 240,
  isPlaying = true,
  mood = 'sunglasses',
} = {}) {
  const plugin = getNativePlugin();
  if (!plugin?.showHyperOsCapsule) return false;
  try {
    await plugin.showHyperOsCapsule({
      title: String(title),
      subtitle: String(subtitle),
      progress: Math.round(Number(progress) || 0),
      maxProgress: Math.max(10, Math.round(Number(maxProgress) || 240)),
      isPlaying: Boolean(isPlaying),
      mood: String(mood || 'sunglasses'),
    });
    return true;
  } catch {
    return false;
  }
}

export async function dismissXiaomiDynamicIsland() {
  const plugin = getNativePlugin();
  if (!plugin?.dismissHyperOsCapsule) return false;
  try {
    await plugin.dismissHyperOsCapsule();
    return true;
  } catch {
    return false;
  }
}

export async function sendNativeDubroNotification({
  title = '🦅 Dubro ti sta fissando!',
  body = 'Fai 2 minuti di Croato adesso e salva la tua Streak!',
  mood = 'angry',
  cta = '🔥 Apri CroatianBox',
} = {}) {
  const plugin = getNativePlugin();
  if (!plugin?.showDubroNotification) return false;
  try {
    await plugin.showDubroNotification({ title, body, mood, cta });
    return true;
  } catch {
    return false;
  }
}

export async function setNativePinnedStreakBar({
  enabled = true,
  streak = 1,
  todayMins = 0,
} = {}) {
  const plugin = getNativePlugin();
  if (!plugin?.setPinnedStreakBar) return false;
  try {
    await plugin.setPinnedStreakBar({
      enabled: Boolean(enabled),
      streak: Number(streak) || 1,
      todayMins: Number(todayMins) || 0,
    });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleNativeDailyReminders({
  enabled = true,
  time = '19:00',
} = {}) {
  const plugin = getNativePlugin();
  if (!plugin?.scheduleDailyReminders) return false;
  try {
    await plugin.scheduleDailyReminders({
      enabled: Boolean(enabled),
      time: String(time || '19:00'),
    });
    return true;
  } catch {
    return false;
  }
}

export async function addNativeMediaControlListener(callback) {
  const plugin = getNativePlugin();
  if (!plugin?.addListener || !callback) return null;
  try {
    const handle = await plugin.addListener('mediaControl', (data) => {
      callback(data);
    });
    return handle;
  } catch {
    return null;
  }
}

export async function exportNativeBackupFile(jsonString, fileName, { share = true } = {}) {
  const plugin = getNativePlugin();
  if (!plugin?.exportBackupFile || !jsonString) return { ok: false };
  try {
    const res = await plugin.exportBackupFile({
      json: String(jsonString),
      fileName: String(fileName || 'croatianbox-backup.json'),
      share: Boolean(share),
    });
    return {
      ok: Boolean(res?.ok),
      savedPath: res?.savedPath || '',
      error: res?.error || '',
    };
  } catch (e) {
    return { ok: false, error: e?.message || 'Errore salvataggio nativo' };
  }
}

export async function saveNativeSilentAutoBackup(jsonString) {
  const plugin = getNativePlugin();
  if (!plugin?.saveSilentAutoBackup || !jsonString) return { ok: false };
  try {
    const res = await plugin.saveSilentAutoBackup({ json: String(jsonString) });
    return { ok: Boolean(res?.ok), savedPath: res?.savedPath || '' };
  } catch {
    return { ok: false };
  }
}

export async function readNativeAutoBackupFromDevice() {
  const plugin = getNativePlugin();
  if (!plugin?.readAutoBackupFromDevice) return { found: false };
  try {
    const res = await plugin.readAutoBackupFromDevice();
    return {
      found: Boolean(res?.found),
      source: res?.source || '',
      json: res?.json || '',
    };
  } catch {
    return { found: false };
  }
}
