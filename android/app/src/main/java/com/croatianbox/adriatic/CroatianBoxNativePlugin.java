package com.croatianbox.adriatic;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Calendar;
import java.util.UUID;

/**
 * Full Native Capacitor Bridge for Xiaomi 17T Pro (HyperOS):
 * - Native Croatian (hr-HR) & Italian (it-IT) TextToSpeech (works with screen OFF)
 * - Spotify-Style MediaSessionCompat + MediaStyle -> Xiaomi HyperOS Dynamic Island & Lockscreen Podcast Player
 * - High-DPI Blue Dubro Home Screen Streak Widget
 * - Rich Heads-Up Dubro Notifications + Runtime Permission + Daily AlarmManager + Pinned Streak Bar
 */
@CapacitorPlugin(name = "CroatianBoxNative")
public class CroatianBoxNativePlugin extends Plugin {

    private static final String PINNED_STREAK_CHANNEL = "croatianbox_pinned_streak_v2";
    private static final int PINNED_STREAK_ID = 7755;

    private CroatianBoxMediaService mediaService;
    private boolean serviceBound = false;

    private final ServiceConnection serviceConnection = new ServiceConnection() {
        @Override
        public void onServiceConnected(ComponentName name, IBinder service) {
            CroatianBoxMediaService.LocalBinder binder = (CroatianBoxMediaService.LocalBinder) service;
            mediaService = binder.getService();
            serviceBound = true;
            mediaService.setMediaControlListener((action, seekPosMs) -> {
                JSObject evt = new JSObject();
                evt.put("action", action);
                evt.put("seekPosMs", seekPosMs);
                notifyListeners("mediaControl", evt);
            });
        }

        @Override
        public void onServiceDisconnected(ComponentName name) {
            serviceBound = false;
            mediaService = null;
        }
    };

    @Override
    public void load() {
        super.load();
        Context ctx = getContext();
        Intent intent = new Intent(ctx, CroatianBoxMediaService.class);
        ctx.startService(intent);
        ctx.bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE);
        ensureNotificationPermissionIfNeeded();
    }

    private boolean ensureNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                if (getActivity() != null) {
                    ActivityCompat.requestPermissions(
                        getActivity(),
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        5051
                    );
                }
                return false;
            }
        }
        return true;
    }

    @PluginMethod
    public void requestPushPermission(PluginCall call) {
        boolean alreadyGranted = ensureNotificationPermissionIfNeeded();
        JSObject ret = new JSObject();
        ret.put("granted", alreadyGranted || Build.VERSION.SDK_INT < 33);
        call.resolve(ret);
    }

    @PluginMethod
    public void setStatusBarTheme(PluginCall call) {
        boolean darkMode = safeBool(call, "darkMode", false);
        if (getActivity() instanceof MainActivity) {
            ((MainActivity) getActivity()).applySystemBarSafePadding(darkMode);
        }
        JSObject ret = new JSObject();
        ret.put("darkMode", darkMode);
        call.resolve(ret);
    }

    private int safeInt(PluginCall call, String key, int def) {
        Double d = call.getDouble(key, (double) def);
        return d != null ? (int) Math.round(d) : def;
    }

    private float safeFloat(PluginCall call, String key, float def) {
        Float f = call.getFloat(key, def);
        return f != null ? f : def;
    }

    private boolean safeBool(PluginCall call, String key, boolean def) {
        Boolean b = call.getBoolean(key, def);
        return b != null ? b : def;
    }

    @PluginMethod
    public void speakTts(PluginCall call) {
        String text = call.getString("text", "");
        String lang = call.getString("lang", "hr-HR");
        float rate = safeFloat(call, "rate", 1.0f);
        String uttId = "utt-" + UUID.randomUUID().toString();

        if (!serviceBound || mediaService == null) {
            Context ctx = getContext();
            Intent intent = new Intent(ctx, CroatianBoxMediaService.class);
            ctx.startService(intent);
            ctx.bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE);
            JSObject ret = new JSObject();
            ret.put("spoken", false);
            call.resolve(ret);
            return;
        }

        mediaService.speak(uttId, text, lang, rate, completedId -> {
            JSObject ret = new JSObject();
            ret.put("spoken", true);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void stopTts(PluginCall call) {
        if (serviceBound && mediaService != null) {
            mediaService.stopSpeakingOnly();
        }
        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void updateStreakWidget(PluginCall call) {
        Context ctx = getContext();
        int streak = safeInt(call, "streak", 1);
        int xp = safeInt(call, "xp", 0);
        int todayMins = safeInt(call, "todayMins", 0);
        String cefr = call.getString("cefr", "A0");
        String mood = call.getString("mood", todayMins >= 5 ? "sunglasses" : "happy");
        String quote = call.getString(
            "quote",
            todayMins >= 5 ? "Svaka čast! La fiamma oggi è salva!" : "Dobar dan! Facciamo 1 lezione rapida?"
        );

        SharedPreferences prefs = ctx.getSharedPreferences(
            CroatianBoxStreakWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit()
            .putInt("streak", streak)
            .putInt("xp", xp)
            .putInt("todayMins", todayMins)
            .putString("cefr", cefr)
            .putString("mood", mood)
            .putString("quote", quote)
            .apply();

        CroatianBoxStreakWidgetProvider.refreshAllWidgets(ctx);

        JSObject ret = new JSObject();
        ret.put("updated", true);
        call.resolve(ret);
    }

    /**
     * Activates the Real Spotify-Style MediaSession + MediaStyle Foreground Notification
     * -> Appears in Xiaomi 17T Pro HyperOS Dynamic Island (waveform pill + expandable card) & Lockscreen!
     */
    @PluginMethod
    public void showHyperOsCapsule(PluginCall call) {
        ensureNotificationPermissionIfNeeded();
        String title = call.getString("title", "CroatianBox Podcast");
        String subtitle = call.getString("subtitle", "Dubro Coach · Croato + Italiano");
        int progressSec = safeInt(call, "progress", 0);
        int maxProgressSec = Math.max(10, safeInt(call, "maxProgress", 240));
        boolean isPlaying = safeBool(call, "isPlaying", true);
        String mood = call.getString("mood", "sunglasses");

        if (serviceBound && mediaService != null) {
            mediaService.updateMediaSessionAndNotification(
                title,
                subtitle,
                progressSec * 1000L,
                maxProgressSec * 1000L,
                isPlaying,
                mood
            );
        }

        JSObject ret = new JSObject();
        ret.put("shown", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void dismissHyperOsCapsule(PluginCall call) {
        if (serviceBound && mediaService != null) {
            mediaService.stopMediaSessionForeground();
        }
        JSObject ret = new JSObject();
        ret.put("dismissed", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void showDubroNotification(PluginCall call) {
        ensureNotificationPermissionIfNeeded();
        String title = call.getString("title", "🦅 Dubro ti osserva!");
        String body = call.getString("body", "Fai 2 minuti di Croato adesso e salva la tua Streak!");
        String mood = call.getString("mood", "angry");
        String cta = call.getString("cta", "🔥 Apri CroatianBox");

        int notifId = 9000 + (int) (System.currentTimeMillis() % 800);
        CroatianBoxAlarmReceiver.postRichDubroNotification(getContext(), title, body, mood, cta, notifId);

        JSObject ret = new JSObject();
        ret.put("sent", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void setPinnedStreakBar(PluginCall call) {
        ensureNotificationPermissionIfNeeded();
        Context ctx = getContext();
        boolean enabled = safeBool(call, "enabled", true);
        int streak = safeInt(call, "streak", 1);
        int todayMins = safeInt(call, "todayMins", 0);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            call.resolve();
            return;
        }

        if (!enabled) {
            nm.cancel(PINNED_STREAK_ID);
            JSObject ret = new JSObject();
            ret.put("pinned", false);
            call.resolve(ret);
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                PINNED_STREAK_CHANNEL,
                "CroatianBox Barra Streak Fissa",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }

        boolean done = todayMins >= 5;
        Bitmap avatar = DubroArtRenderer.createDubroCircularAvatar(256, done ? "sunglasses" : "angry");
        String title = done
            ? ("🔥 " + streak + " Giorni di Streak — Salva! (" + todayMins + "/35m)")
            : ("⚠️ Streak di " + streak + " Giorni a Rischio! (" + todayMins + "/35m)");
        String body = done
            ? "Svaka čast! Dubro è fiero di te. Tocca per fare altri XP."
            : "Dubro ti fissa... Tocca qui per fare 2 minuti veloci e salvare la serie!";

        Intent launchIntent = new Intent(ctx, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            ctx,
            401,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, PINNED_STREAK_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_croatianbox)
            .setLargeIcon(avatar)
            .setContentTitle(title)
            .setContentText(body)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setColor(Color.parseColor(done ? "#00C4B4" : "#1CB0F6"))
            .setProgress(35, Math.max(2, Math.min(35, todayMins)), false)
            .setContentIntent(pi);

        nm.notify(PINNED_STREAK_ID, builder.build());

        JSObject ret = new JSObject();
        ret.put("pinned", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleDailyReminders(PluginCall call) {
        ensureNotificationPermissionIfNeeded();
        Context ctx = getContext();
        String hhmm = call.getString("time", "19:00");
        boolean enabled = call.getBoolean("enabled", true);

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.resolve();
            return;
        }

        int[] slots = new int[]{ 14, 19, 22 };
        int userMinute = 0;
        try {
            String[] parts = hhmm.split(":");
            slots[1] = Integer.parseInt(parts[0]);
            userMinute = Integer.parseInt(parts[1]);
        } catch (Exception ignored) {}

        for (int i = 0; i < slots.length; i++) {
            Intent alarmIntent = new Intent(ctx, CroatianBoxAlarmReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                ctx,
                6100 + i,
                alarmIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            if (!enabled) {
                am.cancel(pi);
            } else {
                Calendar cal = Calendar.getInstance();
                cal.set(Calendar.HOUR_OF_DAY, slots[i]);
                cal.set(Calendar.MINUTE, i == 1 ? userMinute : 30);
                cal.set(Calendar.SECOND, 0);
                if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
                    cal.add(Calendar.DAY_OF_YEAR, 1);
                }
                am.setInexactRepeating(
                    AlarmManager.RTC_WAKEUP,
                    cal.getTimeInMillis(),
                    AlarmManager.INTERVAL_DAY,
                    pi
                );
            }
        }

        JSObject ret = new JSObject();
        ret.put("scheduled", enabled);
        call.resolve(ret);
    }
}
