// Native Android APK Bridge (Xiaomi 17T Pro HyperOS Widget + Dynamic Island Capsule)
// Safely no-ops when running as a standard Web/Vercel PWA in the browser.

export function isNativeAndroidApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}

export async function syncXiaomiNativeWidget({
  streak = 1,
  xp = 0,
  todayMins = 0,
  cefr = 'A0',
  mood = 'happy',
  quote = 'Tocca e fai 2 minuti di Croato!',
} = {}) {
  if (!isNativeAndroidApp()) return false;
  try {
    const plugins = window.Capacitor?.Plugins;
    if (plugins?.CroatianBoxNative?.updateStreakWidget) {
      await plugins.CroatianBoxNative.updateStreakWidget({
        streak,
        xp,
        todayMins,
        cefr,
        mood,
        quote,
      });
      return true;
    }
  } catch {
    // Graceful fallback if plugin isn't attached
  }
  return false;
}

export async function updateXiaomiDynamicIsland({
  title = 'CroatianBox Podcast',
  subtitle = 'Ascolto immersivo Croato-Italiano',
  progress = 0,
  maxProgress = 100,
  isPlaying = true,
  mood = 'sunglasses',
} = {}) {
  if (!isNativeAndroidApp()) return false;
  try {
    const plugins = window.Capacitor?.Plugins;
    if (plugins?.CroatianBoxNative?.showHyperOsCapsule) {
      await plugins.CroatianBoxNative.showHyperOsCapsule({
        title,
        subtitle,
        progress: Math.round(progress),
        maxProgress: Math.round(maxProgress),
        isPlaying,
        mood,
      });
      return true;
    }
  } catch {
    // Ignore on non-HyperOS devices
  }
  return false;
}

export async function dismissXiaomiDynamicIsland() {
  if (!isNativeAndroidApp()) return false;
  try {
    const plugins = window.Capacitor?.Plugins;
    if (plugins?.CroatianBoxNative?.dismissHyperOsCapsule) {
      await plugins.CroatianBoxNative.dismissHyperOsCapsule();
      return true;
    }
  } catch {
    // Ignore
  }
  return false;
}
