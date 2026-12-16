package com.croatianbox.adriatic;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Proprietary Native Home Screen Streak Widget for Xiaomi 17T Pro (HyperOS) & Android
 */
public class CroatianBoxStreakWidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "CroatianBoxWidgetPrefs";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void refreshAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CroatianBoxStreakWidgetProvider.class));
        for (int id : ids) {
            updateSingleWidget(context, manager, id);
        }
    }

    private static void updateSingleWidget(Context context, AppWidgetManager manager, int widgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int streak = prefs.getInt("streak", 1);
        int xp = prefs.getInt("xp", 0);
        int todayMins = prefs.getInt("todayMins", 0);
        String cefr = prefs.getString("cefr", "A0");
        String quote = prefs.getString("quote", "Dubro ti fissa. Fai 2 min ORA e salva la serie!");
        boolean savedToday = todayMins >= 5;

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.croatianbox_streak_widget);

        views.setInt(
            R.id.widget_root,
            "setBackgroundResource",
            savedToday ? R.drawable.widget_bg_saved : R.drawable.widget_bg_danger
        );

        views.setTextViewText(R.id.widget_dubro_face, savedToday ? "😎" : "🦅");
        views.setTextViewText(
            R.id.widget_streak_text,
            "🔥 " + streak + (streak == 1 ? " GIORNO" : " GIORNI")
        );
        views.setTextViewText(R.id.widget_xp_badge, cefr + " · " + xp + " XP");
        views.setTextViewText(R.id.widget_quote_text, quote);
        views.setProgressBar(R.id.widget_progress_bar, 35, Math.max(2, Math.min(35, todayMins)), false);
        views.setTextViewText(
            R.id.widget_mins_text,
            "Oggi: " + todayMins + "/35 min · " + (savedToday ? "SERIE SALVA ✓" : "TOCCA E SALVA LA STREAK!")
        );

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

        manager.updateAppWidget(widgetId, views);
    }
}
