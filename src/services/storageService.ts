import localforage from 'localforage';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  CloudnestSettings,
  DateEntry,
  JournalEntry,
  PenggayMessage,
  PhotoMemory,
} from '../types';

export const DEFAULT_GEMINI_KEY =
  (import.meta as any).env?.VITE_GEMINI_API_KEY || '';

export const DEFAULT_GITHUB_OTA_REPO =
  ((import.meta as any).env?.VITE_GITHUB_OTA_REPO as string | undefined) || 'Notqt/cloudnest';

const store = localforage.createInstance({
  name: 'cloudnest_db',
  storeName: 'memories_v2',
});

const KEYS = {
  dates: 'dates_v2',
  photos: 'photos_v2',
  journals: 'journals_v2',
  settings: 'settings_v2',
  chat: 'penggay_chat_v2',
};

export interface CloudnestWidgetBridgePlugin {
  syncWidgetData(payload: {
    latestPlace: string;
    latestArea: string;
    latestDateTime: string;
    latestFoods: string;
    pinnedNote: string;
    houseMood: string;
    totalDates: number;
    totalPhotos: number;
    datesJson: string;
    thumbBase64?: string;
  }): Promise<{ ok: boolean }>;
  requestAppPermissions(): Promise<{ requested: boolean; missingCount?: number }>;
  savePhotoToCloudnestFolder(payload: {
    fileName: string;
    base64Data: string;
  }): Promise<{ ok: boolean; folder?: string; uri?: string; path?: string }>;
  getInstalledBundleInfo(): Promise<{
    nativeVersionCode: number;
    nativeVersionName: string;
    otaBuildId: string;
    activeServerPath: string;
  }>;
  fetchUrlText(payload: { url: string }): Promise<{ ok: boolean; body: string }>;
  applyOtaBundle(payload: {
    bundleUrl: string;
    buildId: string;
  }): Promise<{ ok: boolean; buildId: string; path: string }>;
}

export const CloudnestNativeBridge =
  registerPlugin<CloudnestWidgetBridgePlugin>('CloudnestWidgetBridge');

export const DEFAULT_SETTINGS: CloudnestSettings = {
  partnerA: '',
  partnerB: '',
  anniversaryDate: '',
  themeMode: 'parchment',
  geminiApiKey: DEFAULT_GEMINI_KEY,
  notificationsEnabled: false,
  notificationPermissionAsked: false,
  storagePermissionAsked: false,
  githubOtaRepo: DEFAULT_GITHUB_OTA_REPO,
  monthlyReminderDay: 1,
  cloudRoamingEnabled: true,
  penggayVoiceEnabled: true,
  penggayVoicePitch: 1.24,
  penggayVoiceRate: 1.03,
  widgetPinnedNote: '',
  widgetHouseMood: 'playing',
  deletedDateIds: [],
  deletedJournalIds: [],
  deletedPhotoIds: [],
};

export function buildPhotoFileName(
  placeName: string,
  dateStr: string,
  existingNames: string[] = []
): string {
  const cleanPlace = (placeName || 'CloudnestDate')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 40) || 'CloudnestDate';
  const cleanDate = /^\d{4}-\d{2}-\d{2}/.test(dateStr)
    ? dateStr.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const base = `${cleanPlace}_${cleanDate}`;
  let candidate = `${base}.jpg`;
  let idx = 2;
  const set = new Set(existingNames.map((n) => n.toLowerCase()));
  while (set.has(candidate.toLowerCase())) {
    candidate = `${base}_${idx}.jpg`;
    idx += 1;
  }
  return candidate;
}

export const buildDriveFileName = buildPhotoFileName;

export async function loadCloudnestState(): Promise<{
  dates: DateEntry[];
  photos: PhotoMemory[];
  journals: JournalEntry[];
  settings: CloudnestSettings;
  chat: PenggayMessage[];
}> {
  const [rawDates, rawPhotos, rawJournals, rawSettings, rawChat] = await Promise.all([
    store.getItem<DateEntry[]>(KEYS.dates),
    store.getItem<PhotoMemory[]>(KEYS.photos),
    store.getItem<JournalEntry[]>(KEYS.journals),
    store.getItem<Partial<CloudnestSettings>>(KEYS.settings),
    store.getItem<PenggayMessage[]>(KEYS.chat),
  ]);

  // Completely blank on fresh install — zero premade dates, journals, or names
  const dates = Array.isArray(rawDates) ? rawDates : [];
  const photos = Array.isArray(rawPhotos) ? rawPhotos : [];
  const journals = Array.isArray(rawJournals) ? rawJournals : [];
  const settings: CloudnestSettings = {
    ...DEFAULT_SETTINGS,
    ...rawSettings,
    geminiApiKey: (rawSettings?.geminiApiKey || '').trim() || DEFAULT_GEMINI_KEY,
    githubOtaRepo: DEFAULT_GITHUB_OTA_REPO,
    deletedDateIds: Array.isArray(rawSettings?.deletedDateIds) ? rawSettings.deletedDateIds : [],
    deletedJournalIds: Array.isArray(rawSettings?.deletedJournalIds)
      ? rawSettings.deletedJournalIds
      : [],
    deletedPhotoIds: Array.isArray(rawSettings?.deletedPhotoIds) ? rawSettings.deletedPhotoIds : [],
  };
  const chat = Array.isArray(rawChat) ? rawChat : [];

  return { dates, photos, journals, settings, chat };
}

export async function saveDates(dates: DateEntry[]): Promise<void> {
  await store.setItem(KEYS.dates, dates);
}

export async function savePhotos(photos: PhotoMemory[]): Promise<void> {
  await store.setItem(KEYS.photos, photos);
}

export async function saveJournals(journals: JournalEntry[]): Promise<void> {
  await store.setItem(KEYS.journals, journals);
}

export async function saveSettings(settings: CloudnestSettings): Promise<void> {
  await store.setItem(KEYS.settings, settings);
}

export async function saveChatHistory(messages: PenggayMessage[]): Promise<void> {
  await store.setItem(KEYS.chat, messages.slice(-60));
}

export async function syncAndroidWidgets(
  dates: DateEntry[],
  photos: PhotoMemory[],
  settings: CloudnestSettings
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const sorted = [...dates].sort((a, b) =>
      `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
    );
    const latest = sorted[0];
    const latestPhoto = latest?.photoIds?.[0]
      ? photos.find((p) => p.id === latest.photoIds[0])
      : photos[0];

    let thumbBase64: string | undefined;
    if (latestPhoto?.dataUrl?.startsWith('data:image')) {
      thumbBase64 = await resizeDataUrlForWidget(latestPhoto.dataUrl, 240);
    }

    const datesPayload = dates.slice(0, 30).map((d) => ({
      place: d.place,
      area: d.area,
      dateTime: `${d.date} · ${formatTime12h(d.time)}`,
      foods: d.foods.map((f) => f.name).slice(0, 3).join(', '),
      note: d.notes || (d.companions ? `${d.place} · ${d.companions}` : d.place),
    }));

    await CloudnestNativeBridge.syncWidgetData({
      latestPlace: latest?.place || 'Cloudnest',
      latestArea: latest?.area || '',
      latestDateTime: latest ? `${latest.date} · ${formatTime12h(latest.time)}` : 'Ready for your first date',
      latestFoods: latest?.foods?.map((f) => f.name).slice(0, 3).join(', ') || '',
      pinnedNote:
        settings.widgetPinnedNote ||
        (latest
          ? `${latest.place}${latest.area ? ` · ${latest.area}` : ''}`
          : 'Pin your first memory inside Cloudnest'),
      houseMood: settings.widgetHouseMood || 'playing',
      totalDates: dates.length,
      totalPhotos: photos.length,
      datesJson: JSON.stringify(datesPayload),
      thumbBase64,
    });
  } catch {
    // Non-fatal on web or if widget bridge unavailable
  }
}

export function formatCoupleNames(partnerA?: string, partnerB?: string): string {
  const a = (partnerA || '').trim();
  const b = (partnerB || '').trim();
  if (a && b) return `${a} & ${b}`;
  if (a) return a;
  if (b) return b;
  return 'Memory Nest';
}

export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return time24 || '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export async function resizeDataUrlForWidget(dataUrl: string, maxDim: number): Promise<string | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(undefined);
      ctx.drawImage(img, 0, 0, w, h);
      const out = canvas.toDataURL('image/jpeg', 0.78);
      resolve(out.split(',')[1]);
    };
    img.onerror = () => resolve(undefined);
    img.src = dataUrl;
  });
}
