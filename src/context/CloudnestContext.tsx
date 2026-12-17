import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import type {
  AppTab,
  CloudnestSettings,
  DateEntry,
  JournalEntry,
  PenggayMessage,
  PhotoMemory,
} from '../types';
import {
  buildPhotoFileName,
  CloudnestNativeBridge,
  DEFAULT_SETTINGS,
  formatCoupleNames,
  loadCloudnestState,
  saveChatHistory,
  saveDates,
  saveJournals,
  savePhotos,
  saveSettings,
  syncAndroidWidgets,
} from '../services/storageService';
import { savePhotoLocallyToDevice } from '../services/driveSyncService';
import {
  checkForGithubOtaUpdate,
  installGithubOtaUpdate,
  type OtaCheckResult,
  type OtaManifest,
} from '../services/otaService';
import {
  requestCloudnestNotifications,
  scheduleMonthlyMemoryNotification,
} from '../services/notificationService';
import {
  fetchSharedManifestResult,
  generatePairCode,
  mergeWithRemoteManifest,
  normalizePairInput,
  pushPhotoShard,
  pushSharedManifest,
} from '../services/pairSyncService';
import { THEME_TOKENS, type ThemeTokens } from '../themes/palettes';

declare global {
  interface Window {
    __cloudnestPendingPairUrl?: string;
  }
}

interface CloudnestContextValue {
  ready: boolean;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  dates: DateEntry[];
  photos: PhotoMemory[];
  journals: JournalEntry[];
  settings: CloudnestSettings;
  tokens: ThemeTokens;
  chatMessages: PenggayMessage[];
  setChatMessages: React.Dispatch<React.SetStateAction<PenggayMessage[]>>;
  addDateEntry: (entry: Omit<DateEntry, 'id' | 'createdAt' | 'updatedAt'>) => DateEntry;
  updateDateEntry: (id: string, patch: Partial<DateEntry>) => void;
  deleteDateEntry: (id: string) => void;
  savePhotoMemory: (
    input: Omit<PhotoMemory, 'id' | 'fileName'> & { fileName?: string }
  ) => Promise<PhotoMemory>;
  updatePhotoMemory: (id: string, patch: Partial<PhotoMemory>) => Promise<PhotoMemory | undefined>;
  deletePhotoMemory: (id: string) => void;
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>) => JournalEntry;
  updateJournalEntry: (id: string, patch: Partial<JournalEntry>) => void;
  deleteJournalEntry: (id: string) => void;
  updateSettings: (patch: Partial<CloudnestSettings>) => void;
  enableNotifications: () => Promise<'granted' | 'denied'>;
  createCouplePair: () => Promise<string>;
  joinCouplePair: (rawCodeOrLink: string) => Promise<boolean>;
  leaveCouplePair: () => void;
  syncCoupleNow: () => Promise<boolean>;
  isSyncingPair: boolean;
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
  penggayOpenSignal: { prompt?: string; nonce: number } | null;
  openPenggayWithPrompt: (prompt: string) => void;
  editingPhotoId: string | null;
  setEditingPhotoId: (id: string | null) => void;
  pendingCameraDateId: string | null;
  openCameraForDate: (dateId: string | null) => void;
  wrappedOpen: boolean;
  setWrappedOpen: (open: boolean) => void;
  availableUpdate: OtaManifest | null;
  availableUpdateKind: 'update-available' | 'apk-required' | null;
  isCheckingUpdates: boolean;
  isApplyingUpdate: boolean;
  checkUpdatesNow: (manual?: boolean, repoOverride?: string) => Promise<OtaCheckResult>;
  applyAvailableUpdate: () => Promise<{ ok: boolean; error?: string }>;
  dismissAvailableUpdate: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const CloudnestContext = createContext<CloudnestContextValue | null>(null);

export const CloudnestProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('board');
  const [dates, setDates] = useState<DateEntry[]>([]);
  const [photos, setPhotos] = useState<PhotoMemory[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [settings, setSettings] = useState<CloudnestSettings>(DEFAULT_SETTINGS);
  const [chatMessages, setChatMessages] = useState<PenggayMessage[]>([]);
  const [isSyncingPair, setIsSyncingPair] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [penggayOpenSignal, setPenggayOpenSignal] = useState<{
    prompt?: string;
    nonce: number;
  } | null>(null);
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [pendingCameraDateId, setPendingCameraDateId] = useState<string | null>(null);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<OtaManifest | null>(null);
  const [availableUpdateKind, setAvailableUpdateKind] = useState<
    'update-available' | 'apk-required' | null
  >(null);
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const applyingRemoteRef = useRef(false);
  const uploadedShardRef = useRef<Map<string, number>>(new Map());
  const syncMutexRef = useRef<Promise<unknown>>(Promise.resolve());
  const stateRef = useRef({ dates, photos, journals, settings });
  stateRef.current = { dates, photos, journals, settings };

  const enqueueSync = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const next = syncMutexRef.current.then(task, task);
    syncMutexRef.current = next.catch(() => {});
    return next;
  }, []);

  const ensurePhotoShardsUploaded = useCallback(
    async (code: string, items: PhotoMemory[]): Promise<void> => {
      for (const p of items) {
        if (!p.dataUrl) continue;
        const ver = p.updatedAt || 1;
        if (uploadedShardRef.current.get(p.id) === ver) continue;
        const ok = await pushPhotoShard(code, p);
        if (ok) {
          uploadedShardRef.current.set(p.id, ver);
        }
      }
    },
    []
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3200);
  }, []);

  useEffect(() => {
    let alive = true;
    loadCloudnestState().then((loaded) => {
      if (!alive) return;
      setDates(loaded.dates);
      setPhotos(loaded.photos);
      setJournals(loaded.journals);
      setSettings(loaded.settings);
      setChatMessages(
        loaded.chat.length > 0
          ? loaded.chat
          : [
              {
                id: 'penggay_welcome',
                sender: 'penggay',
                text: `Hi ${formatCoupleNames(loaded.settings.partnerA, loaded.settings.partnerB)}! I’m Penggay! Tap me anytime if you need fresh date spots near you, directions if you get lost, or a safe space to talk about your journal thoughts.`,
                timestamp: Date.now(),
              },
            ]
      );
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    void saveDates(dates);
    void syncAndroidWidgets(dates, photos, settings);
  }, [dates, photos, settings, ready]);

  useEffect(() => {
    if (ready) void savePhotos(photos);
  }, [photos, ready]);

  useEffect(() => {
    if (ready) void saveJournals(journals);
  }, [journals, ready]);

  useEffect(() => {
    if (ready) void saveSettings(settings);
  }, [settings, ready]);

  useEffect(() => {
    if (ready && chatMessages.length > 0) void saveChatHistory(chatMessages);
  }, [chatMessages, ready]);

  const tokens = useMemo(() => THEME_TOKENS[settings.themeMode] || THEME_TOKENS.parchment, [settings.themeMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--cn-canvas', tokens.bgCanvas);
    root.style.setProperty('--cn-surface', tokens.bgSurface);
    root.style.setProperty('--cn-ink', tokens.inkPrimary);
  }, [tokens]);

  const addDateEntry = useCallback(
    (entry: Omit<DateEntry, 'id' | 'createdAt' | 'updatedAt'>): DateEntry => {
      const now = Date.now();
      const created: DateEntry = {
        ...entry,
        id: `date_${now}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: now,
        updatedAt: now,
      };
      setDates((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateDateEntry = useCallback((id: string, patch: Partial<DateEntry>) => {
    setDates((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: Date.now() } : d))
    );
  }, []);

  const deleteDateEntry = useCallback((id: string) => {
    setDates((prev) => prev.filter((d) => d.id !== id));
    setSettings((prev) => ({
      ...prev,
      deletedDateIds: Array.from(new Set([...(prev.deletedDateIds || []), id])).slice(-200),
    }));
  }, []);

  const savePhotoMemory = useCallback(
    async (
      input: Omit<PhotoMemory, 'id' | 'fileName'> & { fileName?: string }
    ): Promise<PhotoMemory> => {
      const existingNames = photos.map((p) => p.fileName);
      const fileName =
        input.fileName ||
        buildPhotoFileName(input.placeName || 'CloudnestDate', input.capturedAt, existingNames);

      const newPhoto: PhotoMemory = {
        ...input,
        id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fileName,
        updatedAt: Date.now(),
      };

      setPhotos((prev) => [newPhoto, ...prev]);
      if (input.dateEntryId) {
        setDates((prev) =>
          prev.map((d) =>
            d.id === input.dateEntryId
              ? { ...d, photoIds: [newPhoto.id], updatedAt: Date.now() }
              : d
          )
        );
      }

      const localRes = await savePhotoLocallyToDevice(newPhoto);
      if (settings.pairCode) {
        void enqueueSync(async () => {
          await ensurePhotoShardsUploaded(settings.pairCode!, [newPhoto]);
          await pushSharedManifest(settings.pairCode!, {
            ...stateRef.current,
            photos: stateRef.current.photos.some((p) => p.id === newPhoto.id)
              ? stateRef.current.photos
              : [newPhoto, ...stateRef.current.photos],
          });
        });
      }
      if (localRes.saved) {
        showToast(`Saved ${fileName} to ${localRes.folder}`);
      } else {
        showToast(`Saved ${fileName}`);
      }
      return newPhoto;
    },
    [enqueueSync, ensurePhotoShardsUploaded, photos, settings.pairCode, showToast]
  );

  const updatePhotoMemory = useCallback(
    async (id: string, patch: Partial<PhotoMemory>): Promise<PhotoMemory | undefined> => {
      let target: PhotoMemory | undefined;
      setPhotos((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          target = {
            ...p,
            ...patch,
            updatedAt: Date.now(),
          };
          return target;
        })
      );
      if (target && patch.dataUrl) {
        const updatedPhoto = target;
        if (settings.pairCode) {
          void enqueueSync(async () => {
            await ensurePhotoShardsUploaded(settings.pairCode!, [updatedPhoto]);
            await pushSharedManifest(settings.pairCode!, stateRef.current);
          });
        }
        void savePhotoLocallyToDevice(updatedPhoto);
      }
      return target;
    },
    [enqueueSync, ensurePhotoShardsUploaded, settings.pairCode]
  );

  const deletePhotoMemory = useCallback((id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    setDates((prev) =>
      prev.map((d) =>
        d.photoIds.includes(id)
          ? { ...d, photoIds: d.photoIds.filter((pid) => pid !== id), updatedAt: Date.now() }
          : d
      )
    );
    setSettings((prev) => ({
      ...prev,
      deletedPhotoIds: Array.from(new Set([...(prev.deletedPhotoIds || []), id])).slice(-200),
    }));
  }, []);

  const addJournalEntry = useCallback(
    (entry: Omit<JournalEntry, 'id' | 'createdAt' | 'updatedAt'>): JournalEntry => {
      const now = Date.now();
      const created: JournalEntry = {
        ...entry,
        id: `journal_${now}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: now,
        updatedAt: now,
      };
      setJournals((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateJournalEntry = useCallback((id: string, patch: Partial<JournalEntry>) => {
    setJournals((prev) =>
      prev.map((j) => (j.id === id ? { ...j, ...patch, updatedAt: Date.now() } : j))
    );
  }, []);

  const deleteJournalEntry = useCallback((id: string) => {
    setJournals((prev) => prev.filter((j) => j.id !== id));
    setSettings((prev) => ({
      ...prev,
      deletedJournalIds: Array.from(new Set([...(prev.deletedJournalIds || []), id])).slice(-200),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<CloudnestSettings>) => {
    setSettings((prev) => {
      const next: CloudnestSettings = { ...prev, ...patch };
      if (
        patch.partnerA !== undefined ||
        patch.partnerB !== undefined ||
        patch.widgetHouseMood !== undefined ||
        patch.anniversaryDate !== undefined
      ) {
        next.sharedUpdatedAt = Date.now();
      }
      return next;
    });
  }, []);

  // --- Cross-Device Couple Pairing & Real-Time Sync ---
  const pullAndMergeSnapshot = useCallback(
    async (
      codeOverride?: string
    ): Promise<{
      reachable: boolean;
      merged: {
        dates: DateEntry[];
        journals: JournalEntry[];
        photos: PhotoMemory[];
        settings: CloudnestSettings;
      };
    }> => {
      const code = codeOverride || stateRef.current.settings.pairCode;
      const baseSnapshot = stateRef.current;
      if (!code) {
        return { reachable: false, merged: baseSnapshot };
      }

      const fetchRes = await fetchSharedManifestResult(code);
      if (!fetchRes.reachable) {
        return { reachable: false, merged: baseSnapshot };
      }
      if (!fetchRes.found || !fetchRes.manifest) {
        return { reachable: true, merged: baseSnapshot };
      }

      const existingIds = new Set(baseSnapshot.photos.map((p) => p.id));
      const merged = await mergeWithRemoteManifest(code, baseSnapshot, fetchRes.manifest);
      const mergedSettings: CloudnestSettings = {
        ...baseSnapshot.settings,
        ...merged.settingsPatch,
      };
      applyingRemoteRef.current = true;
      try {
        if (merged.changed) {
          setDates(merged.dates);
          setJournals(merged.journals);
          setPhotos(merged.photos);
          for (const p of merged.photos) {
            if (!existingIds.has(p.id)) {
              void savePhotoLocallyToDevice(p);
            }
          }
        }
        setSettings(mergedSettings);
      } finally {
        setTimeout(() => {
          applyingRemoteRef.current = false;
        }, 120);
      }

      return {
        reachable: true,
        merged: {
          dates: merged.dates,
          journals: merged.journals,
          photos: merged.photos,
          settings: mergedSettings,
        },
      };
    },
    []
  );

  const syncCoupleNow = useCallback(async (): Promise<boolean> => {
    const code = stateRef.current.settings.pairCode;
    if (!code) return false;
    setIsSyncingPair(true);
    try {
      return await enqueueSync(async () => {
        const pull = await pullAndMergeSnapshot(code);
        if (!pull.reachable) return false;
        await ensurePhotoShardsUploaded(code, pull.merged.photos);
        const ok = await pushSharedManifest(code, pull.merged);
        if (ok) {
          applyingRemoteRef.current = true;
          setSettings((prev) => ({ ...prev, pairLastSyncedAt: Date.now() }));
          setTimeout(() => {
            applyingRemoteRef.current = false;
          }, 120);
        }
        return ok;
      });
    } finally {
      setIsSyncingPair(false);
    }
  }, [enqueueSync, ensurePhotoShardsUploaded, pullAndMergeSnapshot]);

  const createCouplePair = useCallback(async (): Promise<string> => {
    const code = generatePairCode();
    setIsSyncingPair(true);
    try {
      return await enqueueSync(async () => {
        uploadedShardRef.current.clear();
        const now = Date.now();
        const nextSettings: CloudnestSettings = {
          ...stateRef.current.settings,
          pairCode: code,
          pairJoinedAt: now,
          sharedUpdatedAt: stateRef.current.settings.sharedUpdatedAt || now,
        };
        const snapshot = { ...stateRef.current, settings: nextSettings };
        applyingRemoteRef.current = true;
        setSettings(nextSettings);
        setTimeout(() => {
          applyingRemoteRef.current = false;
        }, 120);

        await ensurePhotoShardsUploaded(code, snapshot.photos);
        await pushSharedManifest(code, snapshot);
        showToast(`Paired! Share code ${code}`);
        return code;
      });
    } finally {
      setIsSyncingPair(false);
    }
  }, [enqueueSync, ensurePhotoShardsUploaded, showToast]);

  const joinCouplePair = useCallback(
    async (rawCodeOrLink: string): Promise<boolean> => {
      const code = normalizePairInput(rawCodeOrLink);
      if (!code || code.length < 4) {
        showToast('Enter a valid pairing code or link.');
        return false;
      }
      setIsSyncingPair(true);
      try {
        return await enqueueSync(async () => {
          uploadedShardRef.current.clear();
          const fetchRes = await fetchSharedManifestResult(code);
          const now = Date.now();
          const baseSettings: CloudnestSettings = {
            ...stateRef.current.settings,
            pairCode: code,
            pairJoinedAt: now,
          };

          if (fetchRes.manifest) {
            const existingIds = new Set(stateRef.current.photos.map((p) => p.id));
            const merged = await mergeWithRemoteManifest(
              code,
              { ...stateRef.current, settings: baseSettings },
              fetchRes.manifest
            );
            const nextSettings = { ...baseSettings, ...merged.settingsPatch };
            applyingRemoteRef.current = true;
            setDates(merged.dates);
            setJournals(merged.journals);
            setPhotos(merged.photos);
            for (const p of merged.photos) {
              if (!existingIds.has(p.id)) {
                void savePhotoLocallyToDevice(p);
              }
            }
            setSettings(nextSettings);
            setTimeout(() => {
              applyingRemoteRef.current = false;
            }, 150);

            if (
              stateRef.current.dates.length > 0 ||
              stateRef.current.journals.length > 0 ||
              stateRef.current.photos.length > 0
            ) {
              await ensurePhotoShardsUploaded(code, merged.photos);
              await pushSharedManifest(code, {
                dates: merged.dates,
                journals: merged.journals,
                photos: merged.photos,
                settings: nextSettings,
              });
            }
            showToast(`Joined shared Nest (${code})!`);
            return true;
          }

          const initSnapshot = { ...stateRef.current, settings: baseSettings };
          applyingRemoteRef.current = true;
          setSettings(baseSettings);
          setTimeout(() => {
            applyingRemoteRef.current = false;
          }, 120);
          await ensurePhotoShardsUploaded(code, initSnapshot.photos);
          await pushSharedManifest(code, initSnapshot);
          showToast(
            fetchRes.reachable
              ? `Connected room ${code}!`
              : `Saved room ${code} — tap Sync Now once online.`
          );
          return true;
        });
      } finally {
        setIsSyncingPair(false);
      }
    },
    [enqueueSync, ensurePhotoShardsUploaded, showToast]
  );

  const leaveCouplePair = useCallback(() => {
    uploadedShardRef.current.clear();
    setSettings((prev) => ({
      ...prev,
      pairCode: undefined,
      pairJoinedAt: undefined,
      pairLastSyncedAt: undefined,
    }));
    showToast('Unpaired from shared Nest.');
  }, [showToast]);

  // Debounced auto-push: pulls & merges first so concurrent edits on two phones never overwrite each other
  useEffect(() => {
    if (!ready || !settings.pairCode || applyingRemoteRef.current) return;
    const code = settings.pairCode;
    const timer = setTimeout(() => {
      if (applyingRemoteRef.current) return;
      void enqueueSync(async () => {
        const pull = await pullAndMergeSnapshot(code);
        if (!pull.reachable) return;
        await ensurePhotoShardsUploaded(code, pull.merged.photos);
        await pushSharedManifest(code, pull.merged);
      });
    }, 550);
    return () => clearTimeout(timer);
  }, [
    ready,
    dates,
    journals,
    photos,
    settings.pairCode,
    settings.partnerA,
    settings.partnerB,
    settings.widgetHouseMood,
    settings.deletedDateIds?.length,
    settings.deletedJournalIds?.length,
    settings.deletedPhotoIds?.length,
    enqueueSync,
    ensurePhotoShardsUploaded,
    pullAndMergeSnapshot,
  ]);

  // Fast 7-second sync polling + app foreground / focus resume sync when paired
  useEffect(() => {
    const code = settings.pairCode;
    if (!ready || !code) return;

    const runPull = () =>
      enqueueSync(async () => {
        await pullAndMergeSnapshot(code);
      });

    void runPull();

    const interval = setInterval(() => {
      void runPull();
    }, 7000);

    const onFocusOrVis = () => {
      if (document.visibilityState === 'visible') {
        void runPull();
      }
    };
    window.addEventListener('focus', onFocusOrVis);
    document.addEventListener('visibilitychange', onFocusOrVis);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVis);
      document.removeEventListener('visibilitychange', onFocusOrVis);
    };
  }, [enqueueSync, pullAndMergeSnapshot, ready, settings.pairCode]);

  // Auto-join pairing code from URL (?pair=...) or Android cloudnest://pair/... deep link
  useEffect(() => {
    if (!ready) return;
    const tryHandleUrl = (raw: string | null | undefined) => {
      if (!raw) return;
      const code = normalizePairInput(raw);
      if (code && code !== stateRef.current.settings.pairCode) {
        void joinCouplePair(code);
      }
    };

    try {
      const params = new URLSearchParams(window.location.search);
      const qPair = params.get('pair');
      if (qPair) tryHandleUrl(qPair);
    } catch {}

    if (window.__cloudnestPendingPairUrl) {
      const pending = window.__cloudnestPendingPairUrl;
      delete window.__cloudnestPendingPairUrl;
      tryHandleUrl(pending);
    }

    const onDeepLink = (ev: Event) => {
      const custom = ev as CustomEvent<string>;
      tryHandleUrl(custom.detail);
    };
    window.addEventListener('cloudnest-pair-link', onDeepLink);
    return () => window.removeEventListener('cloudnest-pair-link', onDeepLink);
  }, [joinCouplePair, ready]);

  const enableNotifications = useCallback(async () => {
    const status = await requestCloudnestNotifications();
    const granted = status === 'granted';
    updateSettings({
      notificationsEnabled: granted,
      notificationPermissionAsked: true,
    });
    if (granted) {
      await scheduleMonthlyMemoryNotification(settings.monthlyReminderDay, dates, photos);
    }
    return status;
  }, [dates, photos, settings.monthlyReminderDay, updateSettings]);

  const openPenggayWithPrompt = useCallback((prompt: string) => {
    setPenggayOpenSignal({ prompt, nonce: Date.now() });
  }, []);

  const openCameraForDate = useCallback((dateId: string | null) => {
    setPendingCameraDateId(dateId);
    setActiveTab('camera');
  }, []);

  const handleSetActiveTab = useCallback((tab: AppTab) => {
    if (tab !== 'camera') {
      setPendingCameraDateId(null);
    }
    setActiveTab(tab);
  }, []);

  // Automatically request Camera, Gallery/Storage, and Notification permissions on first launch
  useEffect(() => {
    if (!ready) return;
    if (settings.notificationPermissionAsked && settings.storagePermissionAsked) return;
    const timer = setTimeout(async () => {
      if (Capacitor.isNativePlatform() && !settings.storagePermissionAsked) {
        try {
          await CloudnestNativeBridge.requestAppPermissions();
        } catch {}
        updateSettings({ storagePermissionAsked: true });
      }
      if (!settings.notificationPermissionAsked) {
        await enableNotifications();
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [enableNotifications, ready, settings.notificationPermissionAsked, settings.storagePermissionAsked, updateSettings]);

  // Automatic GitHub Repo OTA update check (on launch + whenever coming online)
  const checkUpdatesNow = useCallback(
    async (manual = false, repoOverride?: string): Promise<OtaCheckResult> => {
      setIsCheckingUpdates(true);
      try {
        const res = await checkForGithubOtaUpdate(
          repoOverride ?? stateRef.current.settings.githubOtaRepo
        );
        if (
          (res.status === 'update-available' || res.status === 'apk-required') &&
          res.manifest
        ) {
          const isDismissed =
            !manual &&
            stateRef.current.settings.lastDismissedOtaBuildId === res.manifest.buildId;
          if (!isDismissed) {
            setAvailableUpdate(res.manifest);
            setAvailableUpdateKind(res.status);
          }
        } else if (res.status === 'up-to-date') {
          setAvailableUpdate(null);
          setAvailableUpdateKind(null);
        }
        return res;
      } finally {
        setIsCheckingUpdates(false);
      }
    },
    []
  );

  const applyAvailableUpdate = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!availableUpdate || isApplyingUpdate) return { ok: false };
    setIsApplyingUpdate(true);
    try {
      const res = await installGithubOtaUpdate(availableUpdate);
      if (res.ok) {
        setAvailableUpdate(null);
        setAvailableUpdateKind(null);
      }
      return res;
    } finally {
      setIsApplyingUpdate(false);
    }
  }, [availableUpdate, isApplyingUpdate]);

  const dismissAvailableUpdate = useCallback(() => {
    if (availableUpdate?.buildId) {
      updateSettings({ lastDismissedOtaBuildId: availableUpdate.buildId });
    }
    setAvailableUpdate(null);
    setAvailableUpdateKind(null);
  }, [availableUpdate, updateSettings]);

  useEffect(() => {
    if (!ready) return;
    if (!settings.githubOtaRepo?.trim()) return;

    const initialTimer = setTimeout(() => {
      void checkUpdatesNow(false);
    }, 1800);

    const onOnline = () => void checkUpdatesNow(false);
    window.addEventListener('online', onOnline);

    let netRemove: (() => Promise<void>) | null = null;
    if (Capacitor.isNativePlatform()) {
      void Network.addListener('networkStatusChange', (st) => {
        if (st.connected) void checkUpdatesNow(false);
      }).then((handle) => {
        netRemove = () => handle.remove();
      });
    }

    const periodic = setInterval(() => void checkUpdatesNow(false), 15 * 60_000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(periodic);
      window.removeEventListener('online', onOnline);
      if (netRemove) void netRemove();
    };
  }, [checkUpdatesNow, ready, settings.githubOtaRepo]);

  return (
    <CloudnestContext.Provider
      value={{
        ready,
        activeTab,
        setActiveTab: handleSetActiveTab,
        dates,
        photos,
        journals,
        settings,
        tokens,
        chatMessages,
        setChatMessages,
        addDateEntry,
        updateDateEntry,
        deleteDateEntry,
        savePhotoMemory,
        updatePhotoMemory,
        deletePhotoMemory,
        addJournalEntry,
        updateJournalEntry,
        deleteJournalEntry,
        updateSettings,
        enableNotifications,
        createCouplePair,
        joinCouplePair,
        leaveCouplePair,
        syncCoupleNow,
        isSyncingPair,
        isModalOpen,
        setIsModalOpen,
        penggayOpenSignal,
        openPenggayWithPrompt,
        editingPhotoId,
        setEditingPhotoId,
        pendingCameraDateId,
        openCameraForDate,
        wrappedOpen,
        setWrappedOpen,
        availableUpdate,
        availableUpdateKind,
        isCheckingUpdates,
        isApplyingUpdate,
        checkUpdatesNow,
        applyAvailableUpdate,
        dismissAvailableUpdate,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </CloudnestContext.Provider>
  );
};

export function useCloudnest(): CloudnestContextValue {
  const ctx = useContext(CloudnestContext);
  if (!ctx) throw new Error('useCloudnest must be used inside CloudnestProvider');
  return ctx;
}
