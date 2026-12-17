import type {
  JournalPaperId,
  JournalTemplateId,
  PinStyle,
  PolaroidFilterId,
  PolaroidTemplateId,
  StickerKind,
} from '../types';

export interface PolaroidTemplateMeta {
  id: PolaroidTemplateId;
  name: string;
  subtitle: string;
  frameBg: string;
  accentColor: string;
  captionColor: string;
  borderPattern: 'solid' | 'velvet-foil' | 'lace' | 'gingham' | 'botanical' | 'postmark' | 'checker' | 'stars';
}

export const POLAROID_TEMPLATES: PolaroidTemplateMeta[] = [
  {
    id: 'classic-cream',
    name: 'Archival Cream',
    subtitle: 'Warm instant paper',
    frameBg: '#FAF5EC',
    accentColor: '#6B1D2F',
    captionColor: '#2A1217',
    borderPattern: 'solid',
  },
  {
    id: 'burgundy-velvet',
    name: 'Burgundy & Brass',
    subtitle: 'Deep wine with gold border',
    frameBg: '#5C1727',
    accentColor: '#DFB66F',
    captionColor: '#FFF7EE',
    borderPattern: 'velvet-foil',
  },
  {
    id: 'coquette-lace',
    name: 'Coquette Ribbon',
    subtitle: 'Blush paper, lace & bows',
    frameBg: '#FDF0F2',
    accentColor: '#B54B63',
    captionColor: '#4E1624',
    borderPattern: 'lace',
  },
  {
    id: 'gingham-picnic',
    name: 'Picnic Gingham',
    subtitle: 'Burgundy check & cream',
    frameBg: '#F9EFEA',
    accentColor: '#7D2236',
    captionColor: '#3B111C',
    borderPattern: 'gingham',
  },
  {
    id: 'botanical-press',
    name: 'Pressed Blooms',
    subtitle: 'Sage & rose botanical trim',
    frameBg: '#F7F3E8',
    accentColor: '#5D7052',
    captionColor: '#2F271E',
    borderPattern: 'botanical',
  },
  {
    id: 'love-postmark',
    name: 'Love Postmark',
    subtitle: 'Airmail stamps & ink seal',
    frameBg: '#F6EDE0',
    accentColor: '#8B2635',
    captionColor: '#2D1A18',
    borderPattern: 'postmark',
  },
  {
    id: 'retro-diner',
    name: 'Diner Checker',
    subtitle: 'Playful cherry-cream border',
    frameBg: '#FFF8F2',
    accentColor: '#982339',
    captionColor: '#2A1217',
    borderPattern: 'checker',
  },
  {
    id: 'starlight-pearls',
    name: 'Velvet Starlight',
    subtitle: 'Evening plum & pearl dots',
    frameBg: '#2A1019',
    accentColor: '#E8C58E',
    captionColor: '#FBF2EB',
    borderPattern: 'stars',
  },
];

export interface PolaroidFilterMeta {
  id: PolaroidFilterId;
  name: string;
  description: string;
  cssFilter: string;
  overlayTint?: string;
  vignetteAlpha?: number;
}

export const POLAROID_FILTERS: PolaroidFilterMeta[] = [
  {
    id: 'none',
    name: 'Natural (No Filter)',
    description: 'Clean true-to-life shot',
    cssFilter: 'none',
  },
  {
    id: 'sx70-warm',
    name: '1970s SX-70',
    description: 'Creamy warm vintage instant',
    cssFilter: 'contrast(0.94) saturate(0.88) sepia(0.18) brightness(1.03)',
    overlayTint: 'rgba(232, 180, 128, 0.12)',
    vignetteAlpha: 0.22,
  },
  {
    id: 'kodak-gold',
    name: 'Kodak Gold 200',
    description: 'Golden hour nostalgia',
    cssFilter: 'contrast(1.06) saturate(1.12) sepia(0.14) brightness(1.02)',
    overlayTint: 'rgba(245, 198, 108, 0.10)',
    vignetteAlpha: 0.16,
  },
  {
    id: 'sepia-archive',
    name: 'Old Archive',
    description: 'Heirloom sepia film grain',
    cssFilter: 'sepia(0.62) contrast(1.04) brightness(0.97) saturate(0.85)',
    overlayTint: 'rgba(130, 82, 48, 0.14)',
    vignetteAlpha: 0.28,
  },
  {
    id: 'coquette-soft',
    name: 'Soft Coquette',
    description: 'Dreamy rose-tinted film',
    cssFilter: 'contrast(0.93) brightness(1.05) saturate(0.95)',
    overlayTint: 'rgba(218, 134, 152, 0.14)',
    vignetteAlpha: 0.15,
  },
  {
    id: 'disposable-90s',
    name: '90s Disposable',
    description: 'Punchy flash & cool shadows',
    cssFilter: 'contrast(1.14) saturate(1.08) brightness(1.03)',
    overlayTint: 'rgba(84, 136, 132, 0.08)',
    vignetteAlpha: 0.24,
  },
  {
    id: 'classic-bw',
    name: 'Noir Monochrome',
    description: 'Timeless silver gelatin',
    cssFilter: 'grayscale(1) contrast(1.14) brightness(1.01)',
    vignetteAlpha: 0.25,
  },
];

export interface StickerCatalogItem {
  kind: StickerKind;
  label: string;
  category: 'coquette' | 'pets' | 'food' | 'vintage';
}

export const STICKER_CATALOG: StickerCatalogItem[] = [
  { kind: 'satin-bow', label: 'Burgundy Bow', category: 'coquette' },
  { kind: 'pearl-heart', label: 'Pearl Heart', category: 'coquette' },
  { kind: 'lace-doily', label: 'Lace Heart', category: 'coquette' },
  { kind: 'sparkle-stars', label: 'Brass Sparkles', category: 'coquette' },
  { kind: 'cherries', label: 'Sweet Cherries', category: 'food' },
  { kind: 'strawberry', label: 'Strawberry', category: 'food' },
  { kind: 'coffee-cup', label: 'Cafe Cup', category: 'food' },
  { kind: 'cloud-paw', label: 'Cloud Paw', category: 'pets' },
  { kind: 'penggay-paw', label: 'Penggay Paw', category: 'pets' },
  { kind: 'pressed-rose', label: 'Pressed Rose', category: 'vintage' },
  { kind: 'wax-seal', label: 'Wax Seal', category: 'vintage' },
  { kind: 'love-stamp', label: 'Date Stamp', category: 'vintage' },
  { kind: 'butterfly', label: 'Butterfly', category: 'coquette' },
  { kind: 'date-night-tag', label: 'Date Night', category: 'vintage' },
];

export const PIN_STYLE_META: Record<PinStyle, { label: string; color: string }> = {
  'brass-pin': { label: 'Brass Pin', color: '#B58947' },
  'burgundy-wax': { label: 'Wax Seal', color: '#6B1D2F' },
  'satin-bow': { label: 'Satin Bow', color: '#B54B63' },
  'washi-floral': { label: 'Rose Washi', color: '#C87886' },
  'washi-gingham': { label: 'Gingham Tape', color: '#8A3044' },
  'gold-clip': { label: 'Gold Clip', color: '#C29654' },
};

export interface JournalTemplateMeta {
  id: JournalTemplateId;
  name: string;
  tagline: string;
  defaultPaper: JournalPaperId;
  defaultMood: string;
  prompts: string[];
}

export const JOURNAL_TEMPLATES: JournalTemplateMeta[] = [
  {
    id: 'coquette-ribbon',
    name: 'Coquette Ribbon Diary',
    tagline: 'Soft moments, little joys & gratitude notes',
    defaultPaper: 'lace-diary',
    defaultMood: 'Soft & Grateful',
    prompts: [
      'Tiny thing that made me smile today',
      'What felt cozy or romantic lately',
      'One gentle wish for tomorrow',
    ],
  },
  {
    id: 'saloobin-heart',
    name: 'Saloobin & Heart-to-Heart',
    tagline: 'Safe space for heavy thoughts — talk with Penggay anytime',
    defaultPaper: 'parchment',
    defaultMood: 'Reflective',
    prompts: [
      'Ano yung pinaka-mabigat o nasa isip ko ngayon?',
      'Ano yung gusto kong marinig or maramdaman right now?',
      'One kind reminder for myself',
    ],
  },
  {
    id: 'after-date-note',
    name: 'After-Date Love Note',
    tagline: 'Keep the warmth of today’s lakad & food trip',
    defaultPaper: 'burgundy-letter',
    defaultMood: 'Kilig & Full',
    prompts: [
      'Best part of our date today',
      'Funny line or tiny detail I never want to forget',
      'Next spot we promised to try together',
    ],
  },
  {
    id: 'weekly-checkin',
    name: 'Weekly Check-In',
    tagline: 'Slow Sunday reset & quiet intentions',
    defaultPaper: 'dotted-grid',
    defaultMood: 'Grounded',
    prompts: [
      'Highlights of our week',
      'What drained my energy vs. what restored me',
      'Priority & self-care plan next week',
    ],
  },
  {
    id: 'freewrite',
    name: 'Blank Stationery Page',
    tagline: 'Open parchment for any story, poem, or list',
    defaultPaper: 'lined-stationery',
    defaultMood: 'Calm',
    prompts: [],
  },
];

export const JOURNAL_PAPERS: Record<
  JournalPaperId,
  { name: string; bg: string; text: string; border: string; className: string }
> = {
  parchment: {
    name: 'Warm Parchment',
    bg: '#FAF4EA',
    text: '#2A1217',
    border: '#DCCBB9',
    className: '',
  },
  'dotted-grid': {
    name: 'Dotted Bullet Grid',
    bg: '#FFFDF8',
    text: '#2A1217',
    border: '#DECFC1',
    className: 'dotted-paper',
  },
  'lined-stationery': {
    name: 'Ruled Letter Paper',
    bg: '#FDF9F2',
    text: '#2A1217',
    border: '#DFCFC0',
    className: 'lined-paper',
  },
  'lace-diary': {
    name: 'Coquette Blush Diary',
    bg: '#FCF0F3',
    text: '#38131D',
    border: '#E2BCC5',
    className: 'lace-scallop-border',
  },
  'burgundy-letter': {
    name: 'Burgundy Wax Letter',
    bg: '#591626',
    text: '#FFF8F1',
    border: '#B58947',
    className: '',
  },
};
