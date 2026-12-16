package com.croatianbox.adriatic;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import java.util.Random;

/**
 * Fires Scheduled Background Dubro Passive-Aggressive Notifications on Xiaomi HyperOS
 * even when CroatianBox is completely closed!
 */
public class CroatianBoxAlarmReceiver extends BroadcastReceiver {

    public static final String DUBRO_ALERT_CHANNEL = "croatianbox_dubro_alerts_v3";

    private static final String[][] POOL = new String[][] {
        { "angry", "🦅 Dubro ti sta fissando dalla finestra.", "Avevi tempo per guardare il telefono, ma non 2 minuti per il Croato? Interessante." },
        { "shocked", "🔥 ALLARME FIAMMA: La tua Streak è in pericolo!", "Apri CroatianBox per 90 secondi adesso prima che la tua serie si azzeri!" },
        { "sunglasses", "🌶️ Se un croato ti dice 'Ovo je jebeno!', che fai?", "Spoiler: è un super complimento! Scopri lo slang vero in 60 secondi." },
        { "happy", "☕ Una nonna dalmata ti ha preparato il burek caldo...", "Non spezzarle il cuore! Fai 1 dialogo facile senza timer su CroatianBox." },
        { "angry", "😒 'Quest'anno imparo il croato', dicevi...", "Il Genitivo non si impara da solo per osmosi. Tocca qui e fai +45 XP veloci!" }
    };

    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences prefs = context.getSharedPreferences(CroatianBoxStreakWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE);
        int streak = prefs.getInt("streak", 1);

        String[] pick = POOL[new Random().nextInt(POOL.length)];
        String mood = pick[0];
        String title = pick[1];
        String body = pick[2] + " (Serie attuale: " + streak + "g)";

        postRichDubroNotification(context, title, body, mood, "🔥 Apri CroatianBox", 9100 + new Random().nextInt(500));
    }

    public static void ensureAlertChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(
                DUBRO_ALERT_CHANNEL,
                "Dubro Promemoria & Salva-Streak",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("Notifiche motivazionali e passivo-aggressive con la faccia di Dubro");
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 200, 90, 240});
            ch.enableLights(true);
            ch.setLightColor(Color.parseColor("#00C4B4"));
            nm.createNotificationChannel(ch);
        }
    }

    public static void postRichDubroNotification(
        Context context,
        String title,
        String body,
        String mood,
        String ctaTitle,
        int notifId
    ) {
        ensureAlertChannel(context);
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Bitmap avatar = DubroArtRenderer.createDubroCircularAvatar(256, mood != null ? mood : "angry");

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            notifId,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, DUBRO_ALERT_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_croatianbox)
            .setLargeIcon(avatar)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body).setBigContentTitle(title))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setColor(Color.parseColor("#00C4B4"))
            .setVibrate(new long[]{0, 200, 90, 240})
            .setContentIntent(pi)
            .addAction(0, (ctaTitle != null && !ctaTitle.isEmpty()) ? ctaTitle : "Apri CroatianBox", pi);

        nm.notify(notifId, builder.build());
    }
}
