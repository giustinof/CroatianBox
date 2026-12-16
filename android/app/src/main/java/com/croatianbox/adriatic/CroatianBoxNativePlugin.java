package com.croatianbox.adriatic;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;

import androidx.core.app.NotificationCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Native Capacitor Bridge for Xiaomi 17T Pro:
 * 1. Updates Proprietary Native Home Screen Streak Widget
 * 2. Surfaces Live Progress / Podcast Capsule in Xiaomi HyperOS Dynamic Island (Focus Notification / Promoted Ongoing)
 */
@CapacitorPlugin(name = "CroatianBoxNative")
public class CroatianBoxNativePlugin extends Plugin {

    private static final String CHANNEL_ID = "croatianbox_hyperos_island";
    private static final int ISLAND_NOTIFICATION_ID = 7701;

    @PluginMethod
    public void updateStreakWidget(PluginCall call) {
        Context ctx = getContext();
        int streak = call.getInt("streak", 1);
        int xp = call.getInt("xp", 0);
        int todayMins = call.getInt("todayMins", 0);
        String cefr = call.getString("cefr", "A0");
        String quote = call.getString("quote", "Dubro ti fissa. Fai 2 min di Croato!");

        SharedPreferences prefs = ctx.getSharedPreferences(
            CroatianBoxStreakWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit()
            .putInt("streak", streak)
            .putInt("xp", xp)
            .putInt("todayMins", todayMins)
            .putString("cefr", cefr)
            .putString("quote", quote)
            .apply();

        CroatianBoxStreakWidgetProvider.refreshAllWidgets(ctx);

        JSObject ret = new JSObject();
        ret.put("updated", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void showHyperOsCapsule(PluginCall call) {
        Context ctx = getContext();
        String title = call.getString("title", "CroatianBox Podcast");
        String subtitle = call.getString("subtitle", "Ascolto Croato + Italiano");
        int progress = call.getInt("progress", 0);
        int maxProgress = Math.max(1, call.getInt("maxProgress", 100));
        boolean isPlaying = call.getBoolean("isPlaying", true);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "CroatianBox Dynamic Island & Podcast",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Controlli live Podcast e Streak per HyperOS Dynamic Island");
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }

        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            ctx,
            101,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        // Xiaomi HyperOS Focus / Active Capsule & Android 15/16 Live Update extras
        Bundle extras = new Bundle();
        extras.putBoolean("android.requestPromotedOngoing", true);
        extras.putString("miui.focus.ticker", title);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(ctx.getApplicationInfo().icon)
            .setContentTitle((isPlaying ? "🎧 " : "⏸️ ") + title)
            .setContentText(subtitle)
            .setSubText("🔥 CroatianBox")
            .setOngoing(isPlaying)
            .setOnlyAlertOnce(true)
            .setColor(Color.parseColor("#00C4B4"))
            .setColorized(true)
            .setProgress(maxProgress, Math.min(maxProgress, Math.max(0, progress)), false)
            .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pi)
            .addExtras(extras);

        nm.notify(ISLAND_NOTIFICATION_ID, builder.build());

        JSObject ret = new JSObject();
        ret.put("shown", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void dismissHyperOsCapsule(PluginCall call) {
        Context ctx = getContext();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.cancel(ISLAND_NOTIFICATION_ID);
        JSObject ret = new JSObject();
        ret.put("dismissed", true);
        call.resolve(ret);
    }
}
