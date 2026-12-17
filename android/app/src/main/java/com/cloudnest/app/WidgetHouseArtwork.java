package com.cloudnest.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;

/**
 * Renders animated frames (0..5) of the Burgundy & Cream Mini House with Penggay
 * (black-tan dapple dachshund with heterochromia eyes) and Cloud (fluffy white/grey
 * Shih Tzu with coral-pink ponytail) across 6 activities:
 * playing, snack, napping, stargazing, picnic, and cuddling.
 */
public final class WidgetHouseArtwork {
    public static final int FRAME_COUNT = 6;

    private WidgetHouseArtwork() {}

    public static Bitmap renderMiniHouseFrame(String mood, int frameIdx, int width, int height) {
        Bitmap bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);

        boolean night = "stargazing".equals(mood);
        boolean picnic = "picnic".equals(mood);
        boolean cuddling = "cuddling".equals(mood);
        float w = width;
        float h = height;
        float scale = Math.min(w, h) / 210f;
        int f = ((frameIdx % FRAME_COUNT) + FRAME_COUNT) % FRAME_COUNT;

        // Cozy sky / room backdrop
        if (night) {
            p.setColor(Color.parseColor("#2A1019"));
        } else if (picnic) {
            p.setColor(Color.parseColor("#EEF4E8"));
        } else if (cuddling) {
            p.setColor(Color.parseColor("#F7EAEE"));
        } else {
            p.setColor(Color.parseColor("#F5EAE0"));
        }
        c.drawRoundRect(new RectF(0, 0, w, h), 24f, 24f, p);

        // Twinkling stars in stargazing mode
        if (night) {
            float[][] stars = {{0.12f, 0.18f}, {0.26f, 0.11f}, {0.74f, 0.14f}, {0.87f, 0.23f}};
            for (int i = 0; i < stars.length; i++) {
                boolean bright = ((f + i) % 2 == 0);
                p.setColor(bright ? Color.parseColor("#F5D89B") : Color.parseColor("#8E6E46"));
                c.drawCircle(w * stars[i][0], h * stars[i][1], bright ? 5.2f : 3f, p);
            }
        }

        // Courtyard floor (garden grass in picnic mode, warm courtyard otherwise)
        if (night) {
            p.setColor(Color.parseColor("#3B1A24"));
        } else if (picnic) {
            p.setColor(Color.parseColor("#CBE0BE"));
        } else {
            p.setColor(Color.parseColor("#EAD9C7"));
        }
        c.drawRoundRect(new RectF(0, h * 0.72f, w, h), 20f, 20f, p);

        // Mini House Cottage
        float houseW = w * 0.54f;
        float houseLeft = (w - houseW) * 0.5f;
        float houseTop = h * 0.26f;
        float houseBot = h * 0.76f;

        p.setColor(Color.parseColor("#FFFDF8"));
        c.drawRoundRect(new RectF(houseLeft, houseTop, houseLeft + houseW, houseBot), 12f, 12f, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(3f);
        p.setColor(Color.parseColor("#6B1D2F"));
        c.drawRoundRect(new RectF(houseLeft, houseTop, houseLeft + houseW, houseBot), 12f, 12f, p);
        p.setStyle(Paint.Style.FILL);

        Path roof = new Path();
        roof.moveTo(houseLeft - 14f, houseTop + 8f);
        roof.lineTo(w * 0.5f, h * 0.06f);
        roof.lineTo(houseLeft + houseW + 14f, houseTop + 8f);
        roof.close();
        p.setColor(Color.parseColor("#6B1D2F"));
        c.drawPath(roof, p);

        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(3f);
        p.setColor(Color.parseColor("#D5A756"));
        c.drawPath(roof, p);
        p.setStyle(Paint.Style.FILL);

        p.setColor(Color.parseColor("#4B101E"));
        float doorW = houseW * 0.28f;
        c.drawRoundRect(
                new RectF(w * 0.5f - doorW * 0.5f, h * 0.46f, w * 0.5f + doorW * 0.5f, houseBot),
                18f,
                18f,
                p
        );

        p.setColor(Color.parseColor("#E8C58E"));
        c.drawCircle(houseLeft + houseW * 0.2f, h * 0.48f, 9f, p);
        c.drawCircle(houseLeft + houseW * 0.8f, h * 0.48f, 9f, p);

        // Compute animated pet offsets, posture, & props across frames 0..5
        float pX = w * 0.27f;
        float cX = w * 0.73f;
        float pY = h * 0.74f;
        float cY = h * 0.74f;
        boolean pSit = false;
        boolean cSit = false;
        boolean nap = "napping".equals(mood);
        float legPhase = (f % 2 == 0) ? 1f : -1f;

        if ("playing".equals(mood)) {
            float[] walkOffset = {-0.08f, -0.02f, 0.04f, 0.06f, 0.01f, -0.05f};
            pX = w * (0.26f + walkOffset[f]);
            cX = w * (0.74f - walkOffset[f]);
            if (f == 2 || f == 5) {
                pY -= 8f * scale;
            }
            if (f == 3) {
                cSit = true;
            }
            float[] ballPos = {0.50f, 0.56f, 0.61f, 0.48f, 0.39f, 0.44f};
            float[] ballY = {0.79f, 0.67f, 0.77f, 0.64f, 0.78f, 0.70f};
            p.setColor(Color.parseColor("#9E2B44"));
            c.drawCircle(w * ballPos[f], h * ballY[f], 11f * scale, p);
            p.setColor(Color.parseColor("#E5BE7C"));
            c.drawCircle(w * ballPos[f] - 3f, h * ballY[f] - 3f, 3.5f * scale, p);
        } else if ("snack".equals(mood)) {
            float[] approach = {-0.05f, 0.0f, 0.04f, 0.04f, 0.04f, -0.01f};
            pX = w * (0.31f + approach[f]);
            cX = w * (0.69f - approach[f]);
            pSit = f >= 2 && f <= 4;
            cSit = f >= 2 && f <= 4;
            p.setColor(Color.parseColor("#8A2239"));
            c.drawRoundRect(new RectF(w * 0.43f, h * 0.76f, w * 0.57f, h * 0.85f), 8f, 8f, p);
            p.setColor(Color.parseColor("#DFB66F"));
            if (f % 2 == 0) {
                c.drawCircle(w * 0.48f, h * 0.75f, 4.5f * scale, p);
                c.drawCircle(w * 0.52f, h * 0.75f, 4.5f * scale, p);
            }
        } else if (picnic) {
            // Checkered burgundy-cream picnic blanket + basket & strawberries
            float blLeft = w * 0.18f;
            float blRight = w * 0.82f;
            float blTop = h * 0.74f;
            float blBot = h * 0.89f;
            p.setColor(Color.parseColor("#FAF4EC"));
            c.drawRoundRect(new RectF(blLeft, blTop, blRight, blBot), 10f, 10f, p);
            p.setColor(Color.parseColor("#8E2A40"));
            float sq = (blRight - blLeft) / 6f;
            for (int col = 0; col < 6; col += 2) {
                c.drawRect(blLeft + col * sq, blTop + 2f, blLeft + (col + 1) * sq, blBot - 2f, p);
            }
            pX = w * (f < 2 ? 0.28f + f * 0.03f : 0.34f);
            cX = w * (f < 2 ? 0.72f - f * 0.03f : 0.66f);
            pSit = f >= 2;
            cSit = f >= 2;
            // Picnic strawberries + cup in center
            p.setColor(Color.parseColor("#C4314B"));
            c.drawCircle(w * 0.48f, h * (f % 2 == 0 ? 0.77f : 0.75f), 6.5f * scale, p);
            p.setColor(Color.parseColor("#DFB66F"));
            c.drawRoundRect(new RectF(w * 0.52f, h * 0.73f, w * 0.57f, h * 0.81f), 4f, 4f, p);
        } else if (cuddling) {
            // Cozy burgundy velvet couch cushion + Penggay & Cloud snuggling side-by-side w/ hearts
            p.setColor(Color.parseColor("#6B1D2F"));
            c.drawRoundRect(new RectF(w * 0.22f, h * 0.71f, w * 0.78f, h * 0.88f), 16f, 16f, p);
            p.setColor(Color.parseColor("#B54B63"));
            c.drawRoundRect(new RectF(w * 0.25f, h * 0.75f, w * 0.75f, h * 0.86f), 12f, 12f, p);
            pX = w * (f == 0 ? 0.34f : 0.39f);
            cX = w * (f == 0 ? 0.66f : 0.61f);
            pSit = true;
            cSit = true;
            pY = h * (0.72f + (f % 2 == 0 ? -1.5f : 1f) * scale * 0.4f);
            cY = pY;
            p.setColor(Color.parseColor("#B54B63"));
            p.setTextSize((16f + (f % 3) * 3f) * scale);
            c.drawText("♥", w * (0.47f + (f % 2) * 0.03f), h * (0.46f - (f % 3) * 0.05f), p);
            p.setColor(Color.parseColor("#E5BE7C"));
            c.drawText("♥", w * 0.55f, h * (0.50f - ((f + 1) % 3) * 0.04f), p);
        } else if (nap) {
            p.setColor(Color.parseColor("#8E2A40"));
            c.drawRoundRect(new RectF(w * 0.16f, h * 0.75f, w * 0.84f, h * 0.87f), 14f, 14f, p);
            pX = w * 0.34f;
            cX = w * 0.66f;
            float breath = (f % 2 == 0) ? -2f : 1.5f;
            pY += breath * scale;
            cY += breath * scale;
            p.setColor(Color.parseColor("#6B1D2F"));
            p.setTextSize((16f + (f % 3) * 3f) * scale);
            c.drawText("Zzz", w * (0.44f + (f % 2) * 0.03f), h * (0.44f - (f % 3) * 0.05f), p);
        } else {
            pX = w * (f < 2 ? 0.28f + f * 0.04f : 0.36f);
            cX = w * (f < 2 ? 0.72f - f * 0.04f : 0.64f);
            pSit = f >= 2;
            cSit = f >= 2;
            p.setColor(Color.parseColor("#E08C9E"));
            p.setTextSize((18f + (f % 2) * 4f) * scale);
            c.drawText("♥", w * 0.48f, h * (0.44f - (f % 3) * 0.03f), p);
        }

        drawPenggayMini(c, pX, pY, scale, nap, pSit, legPhase);
        drawCloudMini(c, cX, cY, scale, nap, cSit, -legPhase);

        return bmp;
    }

    private static void drawPenggayMini(
            Canvas c, float cx, float cy, float s, boolean napping, boolean sitting, float legSwing) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float bodyY = sitting ? cy - 2 * s : cy;

        p.setStrokeWidth(4.5f * s);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setColor(Color.parseColor("#232022"));
        c.drawLine(cx - 24 * s, bodyY - 2 * s, cx - 35 * s, bodyY - (12 + legSwing * 4) * s, p);

        p.setColor(Color.parseColor("#232022"));
        c.drawRoundRect(new RectF(cx - 26 * s, bodyY - 12 * s, cx + 22 * s, bodyY + 11 * s), 13 * s, 13 * s, p);
        p.setColor(Color.parseColor("#7D8389"));
        c.drawCircle(cx - 10 * s, bodyY - 2 * s, 5.5f * s, p);
        c.drawCircle(cx + 4 * s, bodyY + 2 * s, 4.5f * s, p);

        p.setColor(Color.parseColor("#B46934"));
        float stride = (napping || sitting) ? 0f : legSwing * 4.5f * s;
        c.drawCircle(cx - 15 * s + stride, cy + 13 * s, 5 * s, p);
        c.drawCircle(cx + 12 * s - stride, cy + 13 * s, 5 * s, p);

        float hx = cx + 17 * s;
        float hy = napping ? cy - 7 * s : sitting ? cy - 21 * s : cy - 17 * s;
        p.setColor(Color.parseColor("#232022"));
        c.drawCircle(hx, hy, 15.5f * s, p);
        p.setColor(Color.parseColor("#B46934"));
        c.drawOval(new RectF(hx + 2 * s, hy - 2 * s, hx + 17 * s, hy + 10 * s), p);
        p.setColor(Color.parseColor("#3F4247"));
        c.drawOval(new RectF(hx - 17 * s, hy - 6 * s, hx - 4 * s, hy + 13 * s), p);
        if (!napping) {
            p.setColor(Color.parseColor("#7EC8E8"));
            c.drawCircle(hx - 2 * s, hy - 4 * s, 3.2f * s, p);
            p.setColor(Color.parseColor("#2A1610"));
            c.drawCircle(hx + 7 * s, hy - 4 * s, 3.2f * s, p);
        }
        p.setColor(Color.BLACK);
        c.drawCircle(hx + 15 * s, hy + 2 * s, 3 * s, p);
    }

    private static void drawCloudMini(
            Canvas c, float cx, float cy, float s, boolean napping, boolean sitting, float legSwing) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float bodyY = sitting ? cy - 2 * s : cy;

        p.setColor(Color.parseColor("#E6DFD6"));
        c.drawCircle(cx + 22 * s, bodyY - (8 + legSwing * 3) * s, 7.5f * s, p);

        p.setColor(Color.parseColor("#FAF7F2"));
        c.drawOval(new RectF(cx - 21 * s, bodyY - 12 * s, cx + 21 * s, bodyY + 13 * s), p);

        p.setColor(Color.parseColor("#D8D2C8"));
        float stride = (napping || sitting) ? 0f : legSwing * 4.5f * s;
        c.drawCircle(cx - 11 * s + stride, cy + 13 * s, 5 * s, p);
        c.drawCircle(cx + 11 * s - stride, cy + 13 * s, 5 * s, p);

        float hx = cx - 9 * s;
        float hy = napping ? cy - 7 * s : sitting ? cy - 21 * s : cy - 17 * s;
        p.setColor(Color.parseColor("#FAF7F2"));
        c.drawCircle(hx, hy, 16.5f * s, p);

        p.setColor(Color.parseColor("#8A8785"));
        c.drawOval(new RectF(hx - 19 * s, hy - 6 * s, hx - 9 * s, hy + 12 * s), p);
        c.drawOval(new RectF(hx + 9 * s, hy - 6 * s, hx + 19 * s, hy + 12 * s), p);

        p.setColor(Color.parseColor("#FAF7F2"));
        c.drawCircle(hx + 8 * s, hy - 19 * s, 5.5f * s, p);
        p.setColor(Color.parseColor("#F07088"));
        c.drawRoundRect(new RectF(hx + 2 * s, hy - 17 * s, hx + 12 * s, hy - 12 * s), 3 * s, 3 * s, p);

        if (!napping) {
            p.setColor(Color.parseColor("#1B1312"));
            c.drawCircle(hx - 6 * s, hy - 3 * s, 3 * s, p);
            c.drawCircle(hx + 5 * s, hy - 3 * s, 3 * s, p);
        }
        p.setColor(Color.BLACK);
        c.drawCircle(hx - 0.5f * s, hy + 3 * s, 3.1f * s, p);
    }
}
