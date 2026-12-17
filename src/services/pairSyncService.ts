import type {
  CloudnestSettings,
  DateEntry,
  HouseMood,
  JournalEntry,
  PhotoMemory,
} from '../types';

const SYNC_RELAY_URL = 'https://cloudnest-nest.vercel.app/api/sync';
const PAIR_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface SyncedPhotoMeta {
  id: string;
  dateEntryId?: string;
  journalEntryId?: string;
  mode: 'regular' | 'polaroid';
  fileName: string;
  placeName: string;
  capturedAt: string;
  caption: string;
  polaroidTemplate?: PhotoMemory['polaroidTemplate'];
  polaroidFilter?: PhotoMemory['polaroidFilter'];
  stickers?: PhotoMemory['stickers'];
  adjustments?: PhotoMemory['adjustments'];
  pinTilt?: number;
  updatedAt: number;
}

export interface SharedNestManifest {
  version: number;
  updatedAt: number;
  senderDeviceId: string;
  dates: DateEntry[];
  journals: JournalEntry[];
  photoMetas: SyncedPhotoMeta[];
  deletedDateIds: string[];
  deletedJournalIds: string[];
  deletedPhotoIds: string[];
  sharedSettings: {
    partnerA: string;
    partnerB: string;
    widgetHouseMood: HouseMood;
    anniversaryDate: string;
    updatedAt: number;
  };
}

export interface FetchManifestResult {
  reachable: boolean;
  found: boolean;
  manifest: SharedNestManifest | null;
}

export function getOrCreateDeviceId(): string {
  const key = 'cloudnest_device_id_v1';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const created = `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(key, created);
    return created;
  } catch {
    return `dev_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function generatePairCode(): string {
  const pick = () => PAIR_ALPHABET[Math.floor(Math.random() * PAIR_ALPHABET.length)];
  const g1 = Array.from({ length: 4 }, pick).join('');
  const g2 = Array.from({ length: 4 }, pick).join('');
  return `NEST-${g1}-${g2}`;
}

export function normalizePairInput(raw: string): string {
  let s = (raw || '').trim();
  if (!s) return '';

  // Extract code if user pasted a pairing link or invite message
  const urlMatch = s.match(/(?:pair[=/]|code=)([A-Za-z0-9-]{4,32})/i);
  if (urlMatch?.[1]) {
    s = urlMatch[1];
  } else {
    const tokenMatch = s.match(/\bNEST-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}\b/i);
    if (tokenMatch?.[0]) s = tokenMatch[0];
  }

  const clean = s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length === 12 && clean.startsWith('NEST')) {
    return `NEST-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
  }
  if (clean.length === 8) {
    return `NEST-${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
  }
  return s.toUpperCase().replace(/\s+/g, '-').slice(0, 32);
}

export function buildPairDeepLink(code: string): string {
  return `cloudnest://pair/${encodeURIComponent(normalizePairInput(code))}`;
}

export function buildPairInviteMessage(code: string): string {
  const clean = normalizePairInput(code);
  const link = buildPairDeepLink(clean);
  return `Join our shared Cloudnest!\nPairing Link: ${link}\nPairing Code: ${clean}`;
}

async function deriveRoomMaterial(pairCode: string): Promise<{
  roomHash: string;
  aesKey: CryptoKey | null;
}> {
  const normalized = normalizePairInput(pairCode);
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (subtle) {
    try {
      const enc = new TextEncoder().encode(`cloudnest_pair_v1:${normalized}`);
      const digest = await subtle.digest('SHA-256', enc);
      const bytes = Array.from(new Uint8Array(digest));
      const roomHash = bytes
        .slice(0, 12)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const aesKey = await subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, [
        'encrypt',
        'decrypt',
      ]);
      return { roomHash, aesKey };
    } catch {}
  }

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return {
    roomHash: `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`,
    aesKey: null,
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function sealString(plain: string, aesKey: CryptoKey | null): Promise<string> {
  if (!aesKey || typeof crypto === 'undefined' || !crypto.subtle) {
    return JSON.stringify({ enc: 0, raw: plain });
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);
  return JSON.stringify({
    enc: 1,
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf)),
  });
}

async function unsealString(wrapped: string, aesKey: CryptoKey | null): Promise<string | null> {
  try {
    const parsed = JSON.parse(wrapped);
    if (parsed?.enc === 0 && typeof parsed.raw === 'string') {
      return parsed.raw;
    }
    if (parsed?.enc === 1 && aesKey && typeof crypto !== 'undefined' && crypto.subtle) {
      const iv = base64ToBytes(parsed.iv);
      const ct = base64ToBytes(parsed.ct);
      const plainBuf = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        aesKey,
        ct as BufferSource
      );
      return new TextDecoder().decode(plainBuf);
    }
  } catch {}
  return null;
}

async function compressPhotoForSync(dataUrl: string, maxDim = 760): Promise<string> {
  if (!dataUrl.startsWith('data:image')) return dataUrl;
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
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function toPhotoMeta(p: PhotoMemory): SyncedPhotoMeta {
  return {
    id: p.id,
    dateEntryId: p.dateEntryId,
    journalEntryId: p.journalEntryId,
    mode: p.mode,
    fileName: p.fileName,
    placeName: p.placeName,
    capturedAt: p.capturedAt,
    caption: p.caption,
    polaroidTemplate: p.polaroidTemplate,
    polaroidFilter: p.polaroidFilter,
    stickers: p.stickers,
    adjustments: p.adjustments,
    pinTilt: p.pinTilt,
    updatedAt: p.updatedAt || Date.now(),
  };
}

export async function pushPhotoShard(
  pairCode: string,
  photo: PhotoMemory
): Promise<boolean> {
  if (!photo.dataUrl) return false;
  try {
    const { roomHash, aesKey } = await deriveRoomMaterial(pairCode);
    const compact = await compressPhotoForSync(photo.dataUrl);
    const sealed = await sealString(compact, aesKey);
    const safeId = photo.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const res = await fetch(SYNC_RELAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room: roomHash,
        kind: 'photo',
        photoId: safeId,
        payload: sealed,
      }),
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return Boolean(data?.ok);
  } catch {
    return false;
  }
}

export async function pullPhotoShard(
  pairCode: string,
  photoId: string
): Promise<string | null> {
  try {
    const { roomHash, aesKey } = await deriveRoomMaterial(pairCode);
    const safeId = photoId.replace(/[^a-zA-Z0-9_-]/g, '');
    const res = await fetch(
      `${SYNC_RELAY_URL}?room=${encodeURIComponent(roomHash)}&kind=photo&photoId=${encodeURIComponent(safeId)}&t=${Date.now()}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.found || typeof data?.payload !== 'string') return null;
    return await unsealString(data.payload, aesKey);
  } catch {
    return null;
  }
}

export async function fetchSharedManifestResult(
  pairCode: string
): Promise<FetchManifestResult> {
  try {
    const { roomHash, aesKey } = await deriveRoomMaterial(pairCode);
    const res = await fetch(
      `${SYNC_RELAY_URL}?room=${encodeURIComponent(roomHash)}&kind=manifest&t=${Date.now()}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return { reachable: false, found: false, manifest: null };
    const data = await res.json().catch(() => null);
    if (!data?.ok) return { reachable: false, found: false, manifest: null };
    if (!data.found || typeof data.payload !== 'string') {
      return { reachable: true, found: false, manifest: null };
    }
    const plain = await unsealString(data.payload, aesKey);
    if (!plain) return { reachable: true, found: false, manifest: null };
    const parsed = JSON.parse(plain);
    if (!parsed || typeof parsed !== 'object') {
      return { reachable: true, found: false, manifest: null };
    }
    return {
      reachable: true,
      found: true,
      manifest: parsed as SharedNestManifest,
    };
  } catch {
    return { reachable: false, found: false, manifest: null };
  }
}

export async function fetchSharedManifest(pairCode: string): Promise<SharedNestManifest | null> {
  const res = await fetchSharedManifestResult(pairCode);
  return res.manifest;
}

export async function pushSharedManifest(
  pairCode: string,
  state: {
    dates: DateEntry[];
    journals: JournalEntry[];
    photos: PhotoMemory[];
    settings: CloudnestSettings;
  }
): Promise<boolean> {
  try {
    const { roomHash, aesKey } = await deriveRoomMaterial(pairCode);
    const deviceId = getOrCreateDeviceId();
    const manifest: SharedNestManifest = {
      version: 2,
      updatedAt: Date.now(),
      senderDeviceId: deviceId,
      dates: state.dates,
      journals: state.journals,
      photoMetas: state.photos.map(toPhotoMeta),
      deletedDateIds: state.settings.deletedDateIds || [],
      deletedJournalIds: state.settings.deletedJournalIds || [],
      deletedPhotoIds: state.settings.deletedPhotoIds || [],
      sharedSettings: {
        partnerA: state.settings.partnerA,
        partnerB: state.settings.partnerB,
        widgetHouseMood: state.settings.widgetHouseMood,
        anniversaryDate: state.settings.anniversaryDate,
        updatedAt: state.settings.sharedUpdatedAt || Date.now(),
      },
    };

    const sealed = await sealString(JSON.stringify(manifest), aesKey);
    const res = await fetch(SYNC_RELAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room: roomHash,
        kind: 'manifest',
        payload: sealed,
      }),
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return Boolean(data?.ok);
  } catch {
    return false;
  }
}

function mergeByUpdatedAt<T extends { id: string; updatedAt?: number }>(
  local: T[],
  remote: T[],
  deletedIds: Set<string>
): T[] {
  const map = new Map<string, T>();
  for (const item of local) {
    if (!deletedIds.has(item.id)) map.set(item.id, item);
  }
  for (const item of remote) {
    if (deletedIds.has(item.id)) continue;
    const prev = map.get(item.id);
    if (!prev || (item.updatedAt || 0) > (prev.updatedAt || 0)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export async function mergeWithRemoteManifest(
  pairCode: string,
  local: {
    dates: DateEntry[];
    journals: JournalEntry[];
    photos: PhotoMemory[];
    settings: CloudnestSettings;
  },
  remote: SharedNestManifest
): Promise<{
  dates: DateEntry[];
  journals: JournalEntry[];
  photos: PhotoMemory[];
  settingsPatch: Partial<CloudnestSettings>;
  changed: boolean;
}> {
  const deletedDates = new Set([
    ...(local.settings.deletedDateIds || []),
    ...(remote.deletedDateIds || []),
  ]);
  const deletedJournals = new Set([
    ...(local.settings.deletedJournalIds || []),
    ...(remote.deletedJournalIds || []),
  ]);
  const deletedPhotos = new Set([
    ...(local.settings.deletedPhotoIds || []),
    ...(remote.deletedPhotoIds || []),
  ]);

  const rawMergedDates = mergeByUpdatedAt(local.dates, remote.dates || [], deletedDates);
  const mergedDates = rawMergedDates.map((d) => {
    const filteredIds = (d.photoIds || []).filter((pid) => !deletedPhotos.has(pid));
    return filteredIds.length === (d.photoIds || []).length ? d : { ...d, photoIds: filteredIds };
  });
  const mergedJournals = mergeByUpdatedAt(local.journals, remote.journals || [], deletedJournals);

  // Merge photo metadata & download any missing/updated photo shards from relay
  const localPhotoMap = new Map(local.photos.map((p) => [p.id, p]));
  const mergedPhotoMap = new Map<string, PhotoMemory>();
  for (const p of local.photos) {
    if (!deletedPhotos.has(p.id)) mergedPhotoMap.set(p.id, p);
  }

  for (const rMeta of remote.photoMetas || []) {
    if (deletedPhotos.has(rMeta.id)) continue;
    const existing = localPhotoMap.get(rMeta.id);
    if (existing && (existing.updatedAt || 0) >= (rMeta.updatedAt || 0) && existing.dataUrl) {
      mergedPhotoMap.set(rMeta.id, existing);
      continue;
    }
    const downloaded = await pullPhotoShard(pairCode, rMeta.id);
    const dataUrl = downloaded || existing?.dataUrl || '';
    if (dataUrl) {
      mergedPhotoMap.set(rMeta.id, {
        ...rMeta,
        dataUrl,
        rawDataUrl: existing?.rawDataUrl,
      });
    }
  }

  const mergedPhotos = Array.from(mergedPhotoMap.values()).sort((a, b) =>
    b.capturedAt.localeCompare(a.capturedAt)
  );

  const settingsPatch: Partial<CloudnestSettings> = {
    deletedDateIds: Array.from(deletedDates).slice(-200),
    deletedJournalIds: Array.from(deletedJournals).slice(-200),
    deletedPhotoIds: Array.from(deletedPhotos).slice(-200),
    pairLastSyncedAt: Date.now(),
  };

  if (
    remote.sharedSettings &&
    (remote.sharedSettings.updatedAt || 0) > (local.settings.sharedUpdatedAt || 0)
  ) {
    settingsPatch.partnerA = remote.sharedSettings.partnerA;
    settingsPatch.partnerB = remote.sharedSettings.partnerB;
    settingsPatch.widgetHouseMood = remote.sharedSettings.widgetHouseMood;
    settingsPatch.anniversaryDate = remote.sharedSettings.anniversaryDate;
    settingsPatch.sharedUpdatedAt = remote.sharedSettings.updatedAt;
  }

  const changed =
    JSON.stringify(mergedDates) !== JSON.stringify(local.dates) ||
    JSON.stringify(mergedJournals) !== JSON.stringify(local.journals) ||
    mergedPhotos.length !== local.photos.length ||
    mergedPhotos.some((p, i) => p.id !== local.photos[i]?.id || p.updatedAt !== local.photos[i]?.updatedAt) ||
    (settingsPatch.partnerA !== undefined && settingsPatch.partnerA !== local.settings.partnerA) ||
    (settingsPatch.partnerB !== undefined && settingsPatch.partnerB !== local.settings.partnerB) ||
    (settingsPatch.widgetHouseMood !== undefined &&
      settingsPatch.widgetHouseMood !== local.settings.widgetHouseMood);

  return {
    dates: mergedDates,
    journals: mergedJournals,
    photos: mergedPhotos,
    settingsPatch,
    changed,
  };
}
