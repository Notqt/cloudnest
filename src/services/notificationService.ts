import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { DateEntry, PhotoMemory } from '../types';

const MONTHLY_CHANNEL_ID = 'cloudnest_monthly_memories';
const MONTHLY_NOTIF_ID = 1408;

export async function requestCloudnestNotifications(): Promise<'granted' | 'denied'> {
  if (Capacitor.isNativePlatform()) {
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') {
        await ensureAndroidChannel();
        return 'granted';
      }
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') {
        await ensureAndroidChannel();
        return 'granted';
      }
      return 'denied';
    } catch {
      return 'denied';
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return 'granted';
    const perm = await Notification.requestPermission();
    return perm === 'granted' ? 'granted' : 'denied';
  }
  return 'denied';
}

async function ensureAndroidChannel(): Promise<void> {
  try {
    await LocalNotifications.createChannel({
      id: MONTHLY_CHANNEL_ID,
      name: 'Monthly Memory Highlights & Wrapped',
      description: 'Gentle monthly notifications for your Cloudnest date memories and Wrapped recap.',
      importance: 4,
      visibility: 1,
    });
  } catch {}
}

export function getNextMonthlyTriggerDate(dayOfMonth = 1): Date {
  const safeDay = Math.min(28, Math.max(1, Math.round(dayOfMonth || 1)));
  const now = new Date();
  const candidate = new Date(now.getFullYear(), now.getMonth(), safeDay, 9, 0, 0, 0);
  if (candidate.getTime() <= now.getTime() + 60_000) {
    candidate.setMonth(candidate.getMonth() + 1);
  }
  return candidate;
}

/**
 * Schedules a strictly monthly (not daily, not weekly) memory notification.
 */
export async function scheduleMonthlyMemoryNotification(
  dayOfMonth: number,
  dates: DateEntry[],
  photos: PhotoMemory[]
): Promise<boolean> {
  const nextAt = getNextMonthlyTriggerDate(dayOfMonth);
  const latest = dates[0];
  const body = latest
    ? `Happy 1st of the month! Your Monthly Cloudnest Wrapped is unlocked — relive ${latest.place} & ${photos.length} photos.`
    : 'Happy 1st of the month! Your Monthly Cloudnest Wrapped is ready to open.';

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      await ensureAndroidChannel();
      await LocalNotifications.cancel({ notifications: [{ id: MONTHLY_NOTIF_ID }] }).catch(() => {});
      await LocalNotifications.schedule({
        notifications: [
          {
            id: MONTHLY_NOTIF_ID,
            title: 'Cloudnest · Monthly Memory Nest',
            body,
            channelId: MONTHLY_CHANNEL_ID,
            schedule: {
              at: nextAt,
              every: 'month',
              allowWhileIdle: true,
            },
            extra: { openTab: 'memories' },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }
  return typeof Notification !== 'undefined' && Notification.permission === 'granted';
}

export async function sendTestMemoryNotification(
  dates: DateEntry[],
  photos: PhotoMemory[]
): Promise<boolean> {
  const latest = dates[0];
  const title = 'Cloudnest · Memory Highlight ✨';
  const body = latest
    ? `Monthly MyDay preview: Remember "${latest.place} · ${latest.area}"? (${photos.length} saved photos)`
    : 'Cloudnest MyDay & Monthly Wrapped reminders are active (monthly cadence only!).';

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      await ensureAndroidChannel();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 100000) + 2000,
            title,
            body,
            channelId: MONTHLY_CHANNEL_ID,
            schedule: { at: new Date(Date.now() + 1200) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body, icon: './branding/cloud-icon.png' });
    return true;
  }
  return false;
}
