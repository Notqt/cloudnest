package com.cloudnest.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;

public class CloudnestMiniHouseWidget4x2 extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            CloudnestWidgetHelper.updateWidget4x2(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (CloudnestWidgetHelper.ACTION_CYCLE_HOUSE_MOOD.equals(intent.getAction())) {
            CloudnestWidgetHelper.cycleHouseMood(context);
        }
    }
}
