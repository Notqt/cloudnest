export type AppTab = 'board' | 'camera' | 'journal' | 'settings';

export type ThemeMode = 'parchment' | 'velvet';

export type PinStyle =
  | 'brass-pin'
  | 'burgundy-wax'
  | 'satin-bow'
  | 'washi-floral'
  | 'washi-gingham'
  | 'gold-clip';

export type PaperStyle =
  | 'cream-linen'
  | 'blush-parchment'
  | 'aged-vellum'
  | 'gingham-note'
  | 'burgundy-card';

export type PolaroidTemplateId =
  | 'classic-cream'
  | 'burgundy-velvet'
  | 'coquette-lace'
  | 'gingham-picnic'
  | 'botanical-press'
  | 'love-postmark'
  | 'retro-diner'
  | 'starlight-pearls';

export type PolaroidFilterId =
  | 'none'
  | 'sx70-warm'
  | 'kodak-gold'
  | 'sepia-archive'
  | 'coquette-soft'
  | 'disposable-90s'
  | 'classic-bw';

export type StickerKind =
  | 'satin-bow'
  | 'pearl-heart'
  | 'cherries'
  | 'wax-seal'
  | 'cloud-paw'
  | 'penggay-paw'
  | 'pressed-rose'
  | 'strawberry'
  | 'sparkle-stars'
  | 'love-stamp'
  | 'coffee-cup'
  | 'butterfly'
  | 'date-night-tag'
  | 'lace-doily';

export interface PlacedSticker {
  id: string;
  kind: StickerKind;
  /** Normalized 0..1 coordinates inside export frame */
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
}

export interface PhotoAdjustments {
  brightness: number; // -40..40
  contrast: number; // -40..40
  exposure: number; // -40..40
  warmth: number; // -40..40
  saturation: number; // -40..40
  sharpness: number; // 0..100
  rotationDeg: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  aspectRatio: 'original' | '1:1' | '4:3' | '3:4' | '16:9';
}

export interface DrawStroke {
  color: string;
  width: number;
  /** Normalized 0..1 points relative to image box */
  points: Array<{ x: number; y: number }>;
}

export interface PhotoMemory {
  id: string;
  dateEntryId?: string;
  journalEntryId?: string;
  mode: 'regular' | 'polaroid';
  dataUrl: string;
  rawDataUrl?: string;
  fileName: string;
  placeName: string;
  capturedAt: string;
  caption: string;
  polaroidTemplate?: PolaroidTemplateId;
  polaroidFilter?: PolaroidFilterId;
  stickers?: PlacedSticker[];
  adjustments?: PhotoAdjustments;
  pinTilt?: number;
  updatedAt?: number;
}

export interface FoodItem {
  id: string;
  name: string;
  rating?: number;
  price?: string;
  note?: string;
}

export interface DateEntry {
  id: string;
  place: string;
  area: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  companions: string;
  foods: FoodItem[];
  notes: string;
  mood: string;
  rating: number;
  photoIds: string[];
  paperStyle: PaperStyle;
  pinStyle: PinStyle;
  tiltDeg: number;
  isFavorite?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type JournalTemplateId =
  | 'coquette-ribbon'
  | 'saloobin-heart'
  | 'after-date-note'
  | 'weekly-checkin'
  | 'freewrite';

export type JournalPaperId =
  | 'parchment'
  | 'dotted-grid'
  | 'lined-stationery'
  | 'lace-diary'
  | 'burgundy-letter';

export interface JournalSection {
  prompt: string;
  answer: string;
}

export interface JournalEntry {
  id: string;
  title: string;
  templateId: JournalTemplateId;
  paperId: JournalPaperId;
  mood: string;
  date: string;
  time: string;
  sections: JournalSection[];
  body: string;
  photoIds: string[];
  penggayShared?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type PenggaySkillMode = 'auto' | 'date-guide' | 'navigator' | 'counselor';

export type MascotState = 'isIdle' | 'isHappy' | 'isThinking' | 'isSpeaking' | 'isWalking' | 'isNapping';

export interface PenggayMessage {
  id: string;
  sender: 'user' | 'penggay';
  text: string;
  timestamp: number;
  skillUsed?: PenggaySkillMode;
  mapLinks?: Array<{ label: string; url: string }>;
  sources?: Array<{ title: string; url: string }>;
  actionsSummary?: string[];
  isError?: boolean;
}

export type HouseMood = 'playing' | 'napping' | 'snack' | 'stargazing' | 'picnic' | 'cuddling';

export interface CloudnestSettings {
  partnerA: string;
  partnerB: string;
  anniversaryDate: string;
  themeMode: ThemeMode;
  geminiApiKey: string;
  notificationsEnabled: boolean;
  notificationPermissionAsked: boolean;
  storagePermissionAsked?: boolean;
  githubOtaRepo?: string;
  lastDismissedOtaBuildId?: string;
  monthlyReminderDay: number;
  lastMonthlyNotifMonth?: string;
  lastWrappedDismissedMonth?: string;
  lastMomentDismissedDate?: string;
  cloudRoamingEnabled: boolean;
  penggayVoiceEnabled: boolean;
  penggayVoicePitch: number;
  penggayVoiceRate: number;
  widgetPinnedNote: string;
  widgetHouseMood: HouseMood;
  pairCode?: string;
  pairJoinedAt?: number;
  pairLastSyncedAt?: number;
  sharedUpdatedAt?: number;
  deletedDateIds?: string[];
  deletedJournalIds?: string[];
  deletedPhotoIds?: string[];
}

export interface MemoryHighlight {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  coverPhotoId?: string;
  dateEntryIds: string[];
  photoIds: string[];
  accentColor: string;
}
