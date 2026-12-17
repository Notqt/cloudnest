import type { PaperStyle, ThemeMode } from '../types';

export interface ThemeTokens {
  mode: ThemeMode;
  bgCanvas: string;
  bgBoard: string;
  bgSurface: string;
  bgSurfaceAlt: string;
  bgBurgundy: string;
  bgBurgundyDeep: string;
  bgBlushTint: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  inkOnBurgundy: string;
  accentBurgundy: string;
  accentRose: string;
  accentBrass: string;
  borderHairline: string;
  borderStrong: string;
  shadowCard: string;
}

export const THEME_TOKENS: Record<ThemeMode, ThemeTokens> = {
  parchment: {
    mode: 'parchment',
    bgCanvas: '#F9F4EC',
    bgBoard: '#EDE2D3',
    bgSurface: '#FFFFFF',
    bgSurfaceAlt: '#F3EAE0',
    bgBurgundy: '#6B1D2F',
    bgBurgundyDeep: '#480F1D',
    bgBlushTint: '#F6E6E9',
    inkPrimary: '#241014',
    inkSecondary: '#583A40',
    inkMuted: '#7B5B61',
    inkOnBurgundy: '#FFF9F3',
    accentBurgundy: '#6B1D2F',
    accentRose: '#A8425B',
    accentBrass: '#A67C3E',
    borderHairline: 'rgba(92, 26, 40, 0.14)',
    borderStrong: 'rgba(92, 26, 40, 0.28)',
    shadowCard: '0 2px 6px rgba(42, 16, 22, 0.05), 0 8px 20px rgba(42, 16, 22, 0.06)',
  },
  velvet: {
    mode: 'velvet',
    bgCanvas: '#15080C',
    bgBoard: '#1E0C12',
    bgSurface: '#271018',
    bgSurfaceAlt: '#331721',
    bgBurgundy: '#8C2840',
    bgBurgundyDeep: '#5E1628',
    bgBlushTint: '#3D1924',
    inkPrimary: '#FAF1EA',
    inkSecondary: '#DEC5CA',
    inkMuted: '#B6959C',
    inkOnBurgundy: '#FFF9F4',
    accentBurgundy: '#D46B83',
    accentRose: '#E594A5',
    accentBrass: '#D7AD68',
    borderHairline: 'rgba(248, 232, 224, 0.14)',
    borderStrong: 'rgba(248, 232, 224, 0.26)',
    shadowCard: '0 4px 12px rgba(0, 0, 0, 0.36), 0 12px 26px rgba(0, 0, 0, 0.28)',
  },
};

export const PAPER_CARD_STYLES: Record<
  PaperStyle,
  { label: string; bg: string; border: string; text: string; accent: string }
> = {
  'cream-linen': {
    label: 'Warm Linen',
    bg: '#FFFEFA',
    border: '#DDD0BF',
    text: '#241014',
    accent: '#6B1D2F',
  },
  'blush-parchment': {
    label: 'Coquette Blush',
    bg: '#FDF2F4',
    border: '#E2C0C7',
    text: '#2E1118',
    accent: '#98314B',
  },
  'aged-vellum': {
    label: 'Vintage Vellum',
    bg: '#F7EEDB',
    border: '#D5C19B',
    text: '#332314',
    accent: '#7A4A28',
  },
  'gingham-note': {
    label: 'Picnic Cream',
    bg: '#FDF7F4',
    border: '#DCBEC4',
    text: '#241014',
    accent: '#6B1D2F',
  },
  'burgundy-card': {
    label: 'Velvet Burgundy',
    bg: '#581525',
    border: '#9C6D46',
    text: '#FFF8F1',
    accent: '#E3B979',
  },
};
