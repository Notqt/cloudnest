package com.cloudnest.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.RemoteViews;
import java.io.File;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Random;
import org.json.JSONArray;
import org.json.JSONObject;

public final class CloudnestWidgetHelper {
    public static final String PREFS_NAME = "cloudnest_widget_prefs";
    public static final String ACTION_CYCLE_HOUSE_MOOD = "com.cloudnest.app.ACTION_CYCLE_HOUSE_MOOD";
    private static final String[] MOODS = {"playing", "snack", "napping", "stargazing", "picnic", "cuddling"};

    private static final int[] FLIPPER_4X2_IDS = {
        R.id.widget_house_f0,
        R.id.widget_house_f1,
        R.id.widget_house_f2,
        R.id.widget_house_f3,
        R.id.widget_house_f4,
        R.id.widget_house_f5,
    };

    private static final int[] FLIPPER_4X4_IDS = {
        R.id.widget_4x4_f0,
        R.id.widget_4x4_f1,
        R.id.widget_4x4_f2,
        R.id.widget_4x4_f3,
        R.id.widget_4x4_f4,
        R.id.widget_4x4_f5,
    };

    private CloudnestWidgetHelper() {}

    public static void cycleHouseMood(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String current = prefs.getString("houseMood", "playing");
        int nextIdx = 0;
        for (int i = 0; i < MOODS.length; i++) {
            if (MOODS[i].equals(current)) {
                nextIdx = (i + 1) % MOODS.length;
                break;
            }
        }
        prefs.edit().putString("houseMood", MOODS[nextIdx]).apply();
        updateAllWidgets(context);
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        int[] ids4x2 = mgr.getAppWidgetIds(new ComponentName(context, CloudnestMiniHouseWidget4x2.class));
        for (int id : ids4x2) {
            updateWidget4x2(context, mgr, id);
        }
        int[] ids4x4 = mgr.getAppWidgetIds(new ComponentName(context, CloudnestBoardWidget4x4.class));
        for (int id : ids4x4) {
            updateWidget4x4(context, mgr, id);
        }
    }

    private static MomentSnapshot pickDailyRandomMoment(SharedPreferences prefs) {
        String place = prefs.getString("latestPlace", "Cloudnest");
        String area = prefs.getString("latestArea", "");
        String dt = prefs.getString("latestDateTime", "Pin your first memory");
        String foods = prefs.getString("latestFoods", "");
        String note = prefs.getString("pinnedNote", "Open Cloudnest to pin your first date");

        String rawDates = prefs.getString("datesJson", "[]");
        try {
            JSONArray arr = new JSONArray(rawDates);
            if (arr.length() > 0) {
                String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
                long daySeed = today.hashCode();
                int idx = new Random(daySeed).nextInt(arr.length());
                JSONObject obj = arr.getJSONObject(idx);
                place = obj.optString("place", place);
                area = obj.optString("area", area);
                dt = obj.optString("dateTime", dt);
                foods = obj.optString("foods", foods);
                note = obj.optString("note", note);
            }
        } catch (Exception ignored) {}

        return new MomentSnapshot(place, area, dt, foods, note);
    }

    public static void updateWidget4x2(Context context, AppWidgetManager mgr, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String mood = prefs.getString("houseMood", "playing");
        MomentSnapshot m = pickDailyRandomMoment(prefs);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_mini_house_4x2);
        for (int i = 0; i < FLIPPER_4X2_IDS.length; i++) {
            views.setImageViewBitmap(
                    FLIPPER_4X2_IDS[i],
                    WidgetHouseArtwork.renderMiniHouseFrame(mood, i, 340, 220)
            );
        }

        String summary = m.area.isEmpty() ? m.place : m.place + " · " + m.area;
        views.setTextViewText(R.id.widget_pinned_note, m.note.isEmpty() ? summary : summary + " — " + m.note);
        views.setTextViewText(R.id.widget_house_status, m.dateTime + " · " + moodLabel(mood));

        views.setOnClickPendingIntent(R.id.widget_house_flipper, createCycleMoodIntent(context, 42));
        views.setOnClickPendingIntent(R.id.widget_note_container, createLaunchIntent(context, 43));
        mgr.updateAppWidget(appWidgetId, views);
    }

    public static void updateWidget4x4(Context context, AppWidgetManager mgr, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String mood = prefs.getString("houseMood", "playing");
        int totalDates = prefs.getInt("totalDates", 0);
        int totalPhotos = prefs.getInt("totalPhotos", 0);
        MomentSnapshot m = pickDailyRandomMoment(prefs);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_board_4x4);
        views.setTextViewText(R.id.widget_counts_pill, totalDates + " Dates · " + totalPhotos + " Pics");
        views.setTextViewText(R.id.widget_latest_place, m.area.isEmpty() ? m.place : m.place + " · " + m.area);
        views.setTextViewText(
                R.id.widget_latest_datetime,
                totalDates > 0 ? "Today’s Random Moment · " + m.dateTime : m.dateTime
        );
        views.setTextViewText(
                R.id.widget_latest_foods,
                m.foods.isEmpty() ? (totalDates > 0 ? m.note : "No dates logged yet") : "Ate: " + m.foods
        );
        views.setTextViewText(
                R.id.widget_pinned_note_4x4,
                m.note.isEmpty() ? "" : "“" + m.note + "”"
        );

        for (int i = 0; i < FLIPPER_4X4_IDS.length; i++) {
            views.setImageViewBitmap(
                    FLIPPER_4X4_IDS[i],
                    WidgetHouseArtwork.renderMiniHouseFrame(mood, i, 560, 210)
            );
        }

        File thumbFile = new File(context.getFilesDir(), "widget_thumb.jpg");
        if (thumbFile.exists()) {
            Bitmap bmp = BitmapFactory.decodeFile(thumbFile.getAbsolutePath());
            if (bmp != null) {
                views.setImageViewBitmap(R.id.widget_photo_thumb, bmp);
            }
        }

        views.setOnClickPendingIntent(R.id.widget_house_flipper_4x4, createCycleMoodIntent(context, 44));
        views.setOnClickPendingIntent(R.id.widget_board_card, createLaunchIntent(context, 45));
        views.setOnClickPendingIntent(R.id.widget_header_open, createLaunchIntent(context, 46));
        mgr.updateAppWidget(appWidgetId, views);
    }

    private static PendingIntent createLaunchIntent(Context context, int reqCode) {
        Intent launch = new Intent(context, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
                context,
                reqCode,
                launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static PendingIntent createCycleMoodIntent(Context context, int reqCode) {
        Intent intent = new Intent(context, CloudnestMiniHouseWidget4x2.class);
        intent.setAction(ACTION_CYCLE_HOUSE_MOOD);
        return PendingIntent.getBroadcast(
                context,
                reqCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static String moodLabel(String mood) {
        if ("snack".equals(mood)) return "Snack time";
        if ("napping".equals(mood)) return "Cozy nap";
        if ("stargazing".equals(mood)) return "Stargazing";
        if ("picnic".equals(mood)) return "Garden picnic";
        if ("cuddling".equals(mood)) return "Cuddle couch";
        return "Playing";
    }

    private static final class MomentSnapshot {
        final String place;
        final String area;
        final String dateTime;
        final String foods;
        final String note;

        MomentSnapshot(String place, String area, String dateTime, String foods, String note) {
            this.place = place;
            this.area = area;
            this.dateTime = dateTime;
            this.foods = foods;
            this.note = note;
        }
    }
}
