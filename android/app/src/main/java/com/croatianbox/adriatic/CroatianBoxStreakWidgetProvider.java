package com.croatianbox.adriatic;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.widget.RemoteViews;

/**
 * Proprietary Native Home Screen Streak Widget for Xiaomi 17T Pro (HyperOS)
 * Rendered via High-DPI Canvas Bitmap so it matches the Blue Dubro Web Widget 1:1!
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
        String mood = prefs.getString("mood", todayMins >= 5 ? "sunglasses" : "happy");
        String quote = prefs.getString(
            "quote",
            todayMins >= 5 ? "Svaka čast! La fiamma oggi è salva!" : "Dobar dan! Facciamo 1 lezione rapida?"
        );

        Bitmap widgetBmp = DubroArtRenderer.createBlueHomeWidgetBitmap(streak, xp, todayMins, quote, mood);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.croatianbox_streak_widget);
        views.setImageViewBitmap(R.id.widget_canvas_image, widgetBmp);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);
        views.setOnClickPendingIntent(R.id.widget_canvas_image, pendingIntent);

        manager.updateAppWidget(widgetId, views);
    }
}
