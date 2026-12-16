package com.croatianbox.adriatic;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;

import java.util.Calendar;

/**
 * High-DPI Vector Canvas Renderer for:
 * 1. The Blue Dubro Home Screen Widget (matching the Web Widget design 1:1)
 * 2. Spotify-Style Podcast Album Cover Art for Xiaomi HyperOS Dynamic Island & Lockscreen
 * 3. Circular Dubro Mood Avatars for Native Push Notifications
 */
public class DubroArtRenderer {

    public static void drawDubroAvatar(Canvas canvas, float cx, float cy, float radius, String mood) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float s = radius / 90f; // Scale relative to 200x200 SVG circle radius=90

        canvas.save();
        Path clipCircle = new Path();
        clipCircle.addCircle(cx, cy, radius, Path.Direction.CW);
        canvas.clipPath(clipCircle);

        // Circle Background Gradient
        int cStart = Color.parseColor("#00C4B4");
        int cEnd = Color.parseColor("#028090");
        if ("angry".equals(mood)) {
            cStart = Color.parseColor("#FF5A36");
            cEnd = Color.parseColor("#B91C1C");
        } else if ("sunglasses".equals(mood)) {
            cStart = Color.parseColor("#00C4B4");
            cEnd = Color.parseColor("#0F766E");
        } else if ("shocked".equals(mood)) {
            cStart = Color.parseColor("#FFB703");
            cEnd = Color.parseColor("#EA580C");
        }
        p.setShader(new LinearGradient(cx - radius, cy - radius, cx + radius, cy + radius, cStart, cEnd, Shader.TileMode.CLAMP));
        canvas.drawCircle(cx, cy, radius, p);
        p.setShader(null);

        // Subtle Adriatic Waves at Bottom
        p.setColor(Color.argb(42, 255, 255, 255));
        canvas.drawOval(new RectF(cx - radius * 1.1f, cy + radius * 0.42f, cx + radius * 1.1f, cy + radius * 1.25f), p);

        // Top Feather Tuft
        p.setStyle(Paint.Style.FILL);
        p.setColor(Color.WHITE);
        canvas.drawOval(new RectF(cx - 8 * s, cy - 76 * s, cx + 4 * s, cy - 54 * s), p);
        canvas.drawOval(new RectF(cx + 1 * s, cy - 72 * s, cx + 13 * s, cy - 52 * s), p);

        // Side Wings
        p.setColor(Color.parseColor("#CBD5E1"));
        canvas.drawOval(new RectF(cx - 64 * s, cy + 26 * s, cx - 32 * s, cy + 84 * s), p);
        canvas.drawOval(new RectF(cx + 32 * s, cy + 26 * s, cx + 64 * s, cy + 84 * s), p);

        // Seagull Plump White Head & Body
        Path body = new Path();
        body.moveTo(cx - 38 * s, cy - 18 * s);
        body.cubicTo(cx - 38 * s, cy - 62 * s, cx + 38 * s, cy - 62 * s, cx + 38 * s, cy - 18 * s);
        body.cubicTo(cx + 38 * s, cy + 12 * s, cx + 50 * s, cy + 48 * s, cx + 50 * s, cy + 96 * s);
        body.lineTo(cx - 50 * s, cy + 96 * s);
        body.cubicTo(cx - 50 * s, cy + 48 * s, cx - 38 * s, cy + 12 * s, cx - 38 * s, cy - 18 * s);
        body.close();

        p.setShader(new LinearGradient(cx, cy - 58 * s, cx, cy + 95 * s, Color.WHITE, Color.parseColor("#E2E8F0"), Shader.TileMode.CLAMP));
        canvas.drawPath(body, p);
        p.setShader(null);

        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2.6f * s);
        p.setColor(Color.parseColor("#CBD5E1"));
        canvas.drawPath(body, p);
        p.setStyle(Paint.Style.FILL);

        // Soft Belly / Neck Shadow
        p.setColor(Color.argb(95, 203, 213, 225));
        canvas.drawOval(new RectF(cx - 34 * s, cy + 24 * s, cx + 34 * s, cy + 46 * s), p);

        // Croatian Checkerboard Scarf Hanging Tail (Right)
        canvas.save();
        canvas.rotate(12f, cx + 22 * s, cy + 32 * s);
        RectF tailRect = new RectF(cx + 16 * s, cy + 30 * s, cx + 40 * s, cy + 66 * s);
        p.setColor(Color.WHITE);
        canvas.drawRoundRect(tailRect, 5 * s, 5 * s, p);
        p.setColor(Color.parseColor("#EF4444"));
        canvas.drawRect(cx + 18 * s, cy + 32 * s, cx + 25 * s, cy + 40 * s, p);
        canvas.drawRect(cx + 31 * s, cy + 32 * s, cx + 38 * s, cy + 40 * s, p);
        canvas.drawRect(cx + 24.5f * s, cy + 40 * s, cx + 31.5f * s, cy + 48 * s, p);
        canvas.drawRect(cx + 18 * s, cy + 48 * s, cx + 25 * s, cy + 56 * s, p);
        canvas.drawRect(cx + 31 * s, cy + 48 * s, cx + 38 * s, cy + 56 * s, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2.4f * s);
        p.setColor(Color.parseColor("#1E293B"));
        canvas.drawRoundRect(tailRect, 5 * s, 5 * s, p);
        p.setStyle(Paint.Style.FILL);
        canvas.restore();

        // Main Croatian Checkerboard Scarf Band
        RectF scarfRect = new RectF(cx - 39 * s, cy + 22 * s, cx + 39 * s, cy + 40 * s);
        p.setColor(Color.WHITE);
        canvas.drawRoundRect(scarfRect, 9 * s, 9 * s, p);

        p.setColor(Color.parseColor("#EF4444"));
        float sqW = 11.2f * s;
        float sqH = 7.4f * s;
        canvas.drawRoundRect(new RectF(cx - 35 * s, cy + 23.5f * s, cx - 35 * s + sqW, cy + 23.5f * s + sqH), 2 * s, 2 * s, p);
        canvas.drawRoundRect(new RectF(cx - 12 * s, cy + 23.5f * s, cx - 12 * s + sqW, cy + 23.5f * s + sqH), 2 * s, 2 * s, p);
        canvas.drawRoundRect(new RectF(cx + 11 * s, cy + 23.5f * s, cx + 11 * s + sqW, cy + 23.5f * s + sqH), 2 * s, 2 * s, p);
        canvas.drawRoundRect(new RectF(cx - 23.5f * s, cy + 31f * s, cx - 23.5f * s + sqW, cy + 31f * s + sqH), 2 * s, 2 * s, p);
        canvas.drawRoundRect(new RectF(cx - 0.5f * s, cy + 31f * s, cx - 0.5f * s + sqW, cy + 31f * s + sqH), 2 * s, 2 * s, p);
        canvas.drawRoundRect(new RectF(cx + 22.5f * s, cy + 31f * s, cx + 22.5f * s + sqW, cy + 31f * s + sqH), 2 * s, 2 * s, p);

        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2.6f * s);
        p.setColor(Color.parseColor("#1E293B"));
        canvas.drawRoundRect(scarfRect, 9 * s, 9 * s, p);
        p.setStyle(Paint.Style.FILL);

        // Rosy Cheeks
        p.setColor(Color.argb(175, 253, 164, 175));
        canvas.drawOval(new RectF(cx - 34 * s, cy - 11 * s, cx - 22 * s, cy - 4 * s), p);
        canvas.drawOval(new RectF(cx + 22 * s, cy - 11 * s, cx + 34 * s, cy - 4 * s), p);

        // Eyes by Mood
        if ("sunglasses".equals(mood)) {
            p.setColor(Color.parseColor("#0F172A"));
            p.setStrokeWidth(3.6f * s);
            canvas.drawLine(cx - 38 * s, cy - 25 * s, cx + 38 * s, cy - 25 * s, p);
            canvas.drawRoundRect(new RectF(cx - 34 * s, cy - 26 * s, cx - 5 * s, cy - 7 * s), 6 * s, 6 * s, p);
            canvas.drawRoundRect(new RectF(cx + 5 * s, cy - 26 * s, cx + 34 * s, cy - 7 * s), 6 * s, 6 * s, p);
            p.setColor(Color.parseColor("#38BDF8"));
            p.setStrokeWidth(2.6f * s);
            canvas.drawLine(cx - 27 * s, cy - 22 * s, cx - 30 * s, cy - 11 * s, p);
            canvas.drawLine(cx + 12 * s, cy - 22 * s, cx + 9 * s, cy - 11 * s, p);
        } else if ("angry".equals(mood)) {
            p.setColor(Color.parseColor("#0F172A"));
            canvas.drawCircle(cx - 20 * s, cy - 18 * s, 7.5f * s, p);
            canvas.drawCircle(cx + 20 * s, cy - 18 * s, 7.5f * s, p);
            p.setColor(Color.parseColor("#FF5A36"));
            canvas.drawCircle(cx - 18 * s, cy - 20 * s, 2.3f * s, p);
            canvas.drawCircle(cx + 18 * s, cy - 20 * s, 2.3f * s, p);
            p.setColor(Color.parseColor("#0F172A"));
            p.setStrokeWidth(5f * s);
            p.setStrokeCap(Paint.Cap.ROUND);
            canvas.drawLine(cx - 32 * s, cy - 32 * s, cx - 9 * s, cy - 23 * s, p);
            canvas.drawLine(cx + 32 * s, cy - 32 * s, cx + 9 * s, cy - 23 * s, p);
        } else if ("shocked".equals(mood)) {
            p.setColor(Color.WHITE);
            canvas.drawCircle(cx - 20 * s, cy - 20 * s, 9.5f * s, p);
            canvas.drawCircle(cx + 20 * s, cy - 20 * s, 9.5f * s, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(2.6f * s);
            p.setColor(Color.parseColor("#0F172A"));
            canvas.drawCircle(cx - 20 * s, cy - 20 * s, 9.5f * s, p);
            canvas.drawCircle(cx + 20 * s, cy - 20 * s, 9.5f * s, p);
            p.setStyle(Paint.Style.FILL);
            canvas.drawCircle(cx - 20 * s, cy - 20 * s, 4f * s, p);
            canvas.drawCircle(cx + 20 * s, cy - 20 * s, 4f * s, p);
        } else {
            // Happy / Excited / Thinking Friendly Eyes
            p.setColor(Color.parseColor("#0F172A"));
            canvas.drawCircle(cx - 20 * s, cy - 20 * s, 7.2f * s, p);
            canvas.drawCircle(cx + 20 * s, cy - 20 * s, 7.2f * s, p);
            p.setColor(Color.WHITE);
            canvas.drawCircle(cx - 17.5f * s, cy - 22.5f * s, 2.6f * s, p);
            canvas.drawCircle(cx + 22.5f * s, cy - 22.5f * s, 2.6f * s, p);

            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(2.4f * s);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setColor(Color.parseColor("#64748B"));
            canvas.drawArc(new RectF(cx - 27 * s, cy - 35 * s, cx - 13 * s, cy - 27 * s), 190, 160, false, p);
            canvas.drawArc(new RectF(cx + 13 * s, cy - 35 * s, cx + 27 * s, cy - 27 * s), 190, 160, false, p);
            p.setStyle(Paint.Style.FILL);
        }

        // Golden Seagull Beak
        RectF beakRect = new RectF(cx - 17 * s, cy - 9 * s, cx + 17 * s, cy + 12 * s);
        p.setShader(new LinearGradient(cx - 17 * s, cy - 9 * s, cx + 17 * s, cy + 12 * s,
            Color.parseColor("#FFD166"), Color.parseColor("#F59E0B"), Shader.TileMode.CLAMP));
        canvas.drawOval(beakRect, p);
        p.setShader(null);

        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(2.2f * s);
        p.setColor(Color.parseColor("#B45309"));
        canvas.drawOval(beakRect, p);

        // Smile or Frown curve on beak
        if ("angry".equals(mood)) {
            canvas.drawArc(new RectF(cx - 11 * s, cy + 0 * s, cx + 11 * s, cy + 9 * s), 200, 140, false, p);
        } else {
            canvas.drawArc(new RectF(cx - 13 * s, cy - 5 * s, cx + 13 * s, cy + 5 * s), 15, 150, false, p);
        }
        p.setStyle(Paint.Style.FILL);

        // Red Adriatic Seagull Beak Spot
        p.setColor(Color.parseColor("#DC2626"));
        canvas.drawCircle(cx + 8.5f * s, cy + 3.5f * s, 2.5f * s, p);

        canvas.restore();

        // Crisp White Outer Circle Ring
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(5f * s);
        p.setColor(Color.WHITE);
        canvas.drawCircle(cx, cy, radius, p);
    }

    public static Bitmap createDubroCircularAvatar(int sizePx, String mood) {
        Bitmap bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        float c = sizePx / 2f;
        drawDubroAvatar(canvas, c, c, c - 4f, mood);
        return bmp;
    }

    public static Bitmap createDubroPodcastCoverArt(int sizePx, String mood) {
        Bitmap bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        // Rich Spotify-Podcast Adriatic Night Backdrop
        p.setShader(new LinearGradient(0, 0, sizePx, sizePx,
            Color.parseColor("#0B132B"), Color.parseColor("#028090"), Shader.TileMode.CLAMP));
        canvas.drawRoundRect(new RectF(0, 0, sizePx, sizePx), 44f, 44f, p);
        p.setShader(null);

        // Subtle Glow Halo
        p.setColor(Color.argb(45, 0, 196, 180));
        canvas.drawCircle(sizePx / 2f, sizePx * 0.46f, sizePx * 0.40f, p);

        // Dubro Mascot Centered
        drawDubroAvatar(canvas, sizePx / 2f, sizePx * 0.46f, sizePx * 0.33f, mood != null ? mood : "sunglasses");

        // Bottom Gold Badge
        RectF pill = new RectF(sizePx * 0.16f, sizePx * 0.83f, sizePx * 0.84f, sizePx * 0.94f);
        p.setColor(Color.parseColor("#FFC800"));
        canvas.drawRoundRect(pill, 28f, 28f, p);

        p.setColor(Color.parseColor("#0F172A"));
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        p.setTextSize(sizePx * 0.062f);
        canvas.drawText("CROATIANBOX AI", sizePx / 2f, sizePx * 0.905f, p);

        return bmp;
    }

    /**
     * Renders the Exact Blue Web Widget Design (from Screenshot 3) onto a High-DPI Bitmap!
     */
    public static Bitmap createBlueHomeWidgetBitmap(int streak, int xp, int todayMins, String quote, String moodOverride) {
        int W = 1040;
        int H = 460;
        Bitmap bmp = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        boolean savedToday = todayMins >= 5;
        String mood = (moodOverride != null && !moodOverride.isEmpty())
            ? moodOverride
            : (savedToday ? "sunglasses" : "happy");

        // Blue-to-Adriatic-Teal Gradient Card (Matches Screenshot 3!)
        int bgStart = savedToday ? Color.parseColor("#00C4B4") : Color.parseColor("#1CB0F6");
        int bgEnd = Color.parseColor("#028090");

        RectF cardRect = new RectF(6, 6, W - 6, H - 6);
        p.setShader(new LinearGradient(0, 0, W, H, bgStart, bgEnd, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(cardRect, 66f, 66f, p);
        p.setShader(null);

        // Subtle Inner Glass Border
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(3f);
        p.setColor(Color.argb(55, 255, 255, 255));
        canvas.drawRoundRect(cardRect, 66f, 66f, p);
        p.setStyle(Paint.Style.FILL);

        // Left: Crisp Vector Dubro Mascot Circle
        drawDubroAvatar(canvas, 178f, 232f, 128f, mood);

        // Right Column Start X
        float rx = 344f;

        // 1. Golden Flame Icon + Giant Streak Count ("1 GIORNO")
        Path flame = new Path();
        float fx = rx + 24f;
        float fy = 104f;
        flame.moveTo(fx, fy - 34f);
        flame.cubicTo(fx + 26f, fy - 10f, fx + 28f, fy + 26f, fx, fy + 34f);
        flame.cubicTo(fx - 28f, fy + 26f, fx - 24f, fy - 6f, fx - 6f, fy - 18f);
        flame.cubicTo(fx - 4f, fy - 6f, fx + 4f, fy - 14f, fx, fy - 34f);
        flame.close();
        p.setColor(Color.parseColor("#FFC800"));
        canvas.drawPath(flame, p);

        p.setColor(Color.WHITE);
        p.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        p.setTextSize(86f);
        String streakNumStr = String.valueOf(Math.max(1, streak));
        canvas.drawText(streakNumStr, rx + 62f, 134f, p);

        float numWidth = p.measureText(streakNumStr);
        p.setTextSize(30f);
        p.setColor(Color.argb(240, 255, 255, 255));
        canvas.drawText(streak == 1 ? "GIORNO" : "GIORNI", rx + 76f + numWidth, 132f, p);

        // Top-Right Dark XP Capsule ("⚡ 0 XP")
        String xpText = "⚡ " + xp + " XP";
        p.setTextSize(26f);
        float xpTextW = p.measureText(xpText);
        RectF xpPill = new RectF(W - xpTextW - 96f, 76f, W - 44f, 130f);
        p.setColor(Color.argb(72, 11, 19, 43));
        canvas.drawRoundRect(xpPill, 27f, 27f, p);

        p.setColor(Color.parseColor("#FFC800"));
        p.setTextAlign(Paint.Align.CENTER);
        canvas.drawText(xpText, xpPill.centerX(), 112f, p);
        p.setTextAlign(Paint.Align.LEFT);

        // 2. Motivational / Greeting Line
        String cleanQuote = (quote == null || quote.isEmpty())
            ? (savedToday ? "Svaka čast! La fiamma oggi è salva!" : "Dobar dan! Facciamo 1 lezione rapida?")
            : quote;
        if (cleanQuote.length() > 42) {
            cleanQuote = cleanQuote.substring(0, 40) + "…";
        }
        p.setColor(Color.WHITE);
        p.setTextSize(31f);
        canvas.drawText(cleanQuote, rx, 198f, p);

        // 3. Rolling 7-Day Weekday Boxes (e.g. G V S D L M M ending today!)
        String[] itDayLetters = {"D", "L", "M", "M", "G", "V", "S"}; // Calendar.SUNDAY=1..SATURDAY=7
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_YEAR, -6);

        float boxW = 78f;
        float boxH = 66f;
        float boxGap = 14f;
        float boxTop = 232f;

        for (int i = 0; i < 7; i++) {
            int dow = cal.get(Calendar.DAY_OF_WEEK); // 1..7
            String letter = itDayLetters[(dow - 1) % 7];
            boolean isToday = (i == 6);
            // Highlight previous streak days in gold too!
            int daysAgo = 6 - i;
            boolean dayDone = (isToday && savedToday) || (!isToday && daysAgo < streak && savedToday) || (!isToday && daysAgo <= (streak - 1) && streak > 1);

            float bx = rx + i * (boxW + boxGap);
            RectF bRect = new RectF(bx, boxTop, bx + boxW, boxTop + boxH);

            if (dayDone) {
                p.setStyle(Paint.Style.FILL);
                p.setColor(Color.parseColor("#FFC800"));
                canvas.drawRoundRect(bRect, 18f, 18f, p);
                p.setColor(Color.parseColor("#0F172A"));
            } else if (isToday) {
                p.setStyle(Paint.Style.FILL);
                p.setColor(Color.argb(65, 255, 255, 255));
                canvas.drawRoundRect(bRect, 18f, 18f, p);
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeWidth(4.5f);
                p.setColor(Color.parseColor("#FFC800"));
                canvas.drawRoundRect(bRect, 18f, 18f, p);
                p.setStyle(Paint.Style.FILL);
                p.setColor(Color.WHITE);
            } else {
                p.setStyle(Paint.Style.FILL);
                p.setColor(Color.argb(58, 11, 19, 43));
                canvas.drawRoundRect(bRect, 18f, 18f, p);
                p.setColor(Color.argb(200, 255, 255, 255));
            }

            p.setTextSize(27f);
            p.setTextAlign(Paint.Align.CENTER);
            canvas.drawText(letter, bRect.centerX(), boxTop + 43f, p);
            p.setTextAlign(Paint.Align.LEFT);

            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        // 4. Bottom Crisp White CTA Pill Button ("▶ Tocca e salva la Streak")
        String ctaLabel = savedToday
            ? ("Oggi: " + todayMins + "/35m ✓ Continua")
            : "Tocca e salva la Streak";
        p.setTextSize(28f);
        float ctaTextW = p.measureText(ctaLabel);
        RectF ctaRect = new RectF(rx, 332f, rx + ctaTextW + 106f, 402f);

        // Soft Shadow
        p.setColor(Color.argb(45, 11, 19, 43));
        canvas.drawRoundRect(new RectF(ctaRect.left, ctaRect.top + 6f, ctaRect.right, ctaRect.bottom + 6f), 35f, 35f, p);

        // White Pill
        p.setColor(Color.WHITE);
        canvas.drawRoundRect(ctaRect, 35f, 35f, p);

        // Green Play Triangle
        Path playTri = new Path();
        float px = rx + 34f;
        float py = ctaRect.centerY();
        playTri.moveTo(px, py - 13f);
        playTri.lineTo(px + 22f, py);
        playTri.lineTo(px, py + 13f);
        playTri.close();
        p.setColor(Color.parseColor("#58CC02"));
        canvas.drawPath(playTri, p);

        p.setColor(Color.parseColor("#0F172A"));
        canvas.drawText(ctaLabel, rx + 70f, ctaRect.centerY() + 10f, p);

        return bmp;
    }
}
