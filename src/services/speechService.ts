import { Capacitor } from '@capacitor/core';
import { TextToSpeech, type TTSOptions } from '@capacitor-community/text-to-speech';

interface SpeakOptions {
  onStart?: () => void;
  onEnd?: (completed: boolean) => void;
  rate?: number;
  pitch?: number;
}

interface ActiveSpeech {
  finish: (completed: boolean) => void;
  cancel: () => void;
}

let activeSpeech: ActiveSpeech | null = null;

// Penggay ("babae na medyo bata"): gentle, bright, youthful female voice
const DEFAULT_FEMALE_RATE = 1.03;
const DEFAULT_FEMALE_PITCH = 1.24;

const isNative = (): boolean =>
  typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();

export const sanitizeForSpeech = (text: string): string =>
  text
    .replace(
      /[\u{1F300}-\u{1F5FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu,
      ''
    )
    .replace(/₱/g, 'pesos ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_#`~$\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const estimateSpeechMs = (text: string, rate: number): number => {
  const words = text.trim().split(/\s+/).length;
  const ms = (words / 2.4 / Math.max(0.5, rate)) * 1000 + 3500;
  return Math.max(5000, Math.min(90000, ms));
};

const YOUNG_FEMALE_HINTS = [
  'aria',
  'jenny',
  'ava',
  'emma',
  'samantha',
  'natasha',
  'claire',
  'michelle',
  'chloe',
  'phoebe',
  'sara',
  'google us english',
  'google uk english female',
  'female',
  'woman',
  'girl',
];

const MALE_EXCLUDE_HINTS = [
  'male',
  'man',
  'guy',
  'mark',
  'david',
  'george',
  'james',
  'ryan',
  'liam',
  'daniel',
  'andrew',
  'christopher',
  'angelo',
  'bass',
  'baritone',
];

let cachedNativeVoiceIdx: number | undefined;
let nativeWarmupPromise: Promise<void> | null = null;

const warmNativeEngine = (): Promise<void> => {
  if (!nativeWarmupPromise) {
    nativeWarmupPromise = TextToSpeech.getSupportedVoices()
      .then((res) => {
        const list = res?.voices || [];
        const pickedIdx = list.findIndex((v) => {
          const id = `${v.name} ${v.lang}`.toLowerCase();
          return (
            id.includes('en') &&
            YOUNG_FEMALE_HINTS.some((h) => id.includes(h)) &&
            !MALE_EXCLUDE_HINTS.some((m) => id.includes(m))
          );
        });
        if (pickedIdx >= 0) {
          cachedNativeVoiceIdx = pickedIdx;
        }
      })
      .catch(() => {});
  }
  return nativeWarmupPromise;
};

export const warmPenggayVoice = (): void => {
  if (isNative()) {
    void warmNativeEngine();
    return;
  }
  try {
    window.speechSynthesis?.getVoices();
  } catch {}
};

export const stopPenggaySpeech = (): void => {
  const current = activeSpeech;
  if (!current) return;
  current.finish(false);
  try {
    current.cancel();
  } catch {}
};

const pickWebFemaleVoice = (voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined => {
  const enYoungFemale = voices.find((v) => {
    const id = `${v.name} ${v.lang}`.toLowerCase();
    return (
      id.includes('en') &&
      YOUNG_FEMALE_HINTS.some((h) => id.includes(h)) &&
      !MALE_EXCLUDE_HINTS.some((m) => id.includes(m))
    );
  });
  if (enYoungFemale) return enYoungFemale;

  const enFemale = voices.find((v) => {
    const id = `${v.name} ${v.lang}`.toLowerCase();
    return id.includes('en') && !MALE_EXCLUDE_HINTS.some((m) => id.includes(m));
  });
  if (enFemale) return enFemale;

  return voices.find((v) => !MALE_EXCLUDE_HINTS.some((m) => v.name.toLowerCase().includes(m)));
};

export async function speakPenggayText(rawText: string, options: SpeakOptions = {}): Promise<void> {
  const clean = sanitizeForSpeech(rawText);
  if (!clean) {
    options.onEnd?.(false);
    return;
  }

  stopPenggaySpeech();

  const rate = options.rate ?? DEFAULT_FEMALE_RATE;
  const pitch = options.pitch ?? DEFAULT_FEMALE_PITCH;
  let settled = false;
  let safetyTimer: ReturnType<typeof setTimeout> | null = null;
  let currentCancel: () => void = () => {};

  const finish = (completed: boolean) => {
    if (settled) return;
    settled = true;
    if (safetyTimer) clearTimeout(safetyTimer);
    if (activeSpeech?.finish === finish) {
      activeSpeech = null;
    }
    options.onEnd?.(completed);
  };

  activeSpeech = {
    finish,
    cancel: () => currentCancel(),
  };

  safetyTimer = setTimeout(() => {
    finish(true);
  }, estimateSpeechMs(clean, rate));

  if (isNative()) {
    try {
      await warmNativeEngine();
      if (settled) return;

      let nativeCancelled = false;
      currentCancel = () => {
        nativeCancelled = true;
        void TextToSpeech.stop().catch(() => {});
      };

      options.onStart?.();
      const ttsOpts: TTSOptions = {
        text: clean,
        lang: 'en-US',
        rate,
        pitch,
        volume: 1.0,
        category: 'ambient',
      };
      if (typeof cachedNativeVoiceIdx === 'number') {
        ttsOpts.voice = cachedNativeVoiceIdx;
      }

      await TextToSpeech.speak(ttsOpts);
      if (!nativeCancelled) finish(true);
      return;
    } catch {
      // Fall through to Web Speech if native TTS engine is missing
    }
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    finish(false);
    return;
  }

  const synth = window.speechSynthesis;
  const speakWeb = () => {
    if (settled) return;
    const voices = synth.getVoices();
    const chosen = pickWebFemaleVoice(voices);
    const utterance = new SpeechSynthesisUtterance(clean);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    } else {
      utterance.lang = 'en-US';
    }
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = 1.0;

    currentCancel = () => {
      try {
        synth.cancel();
      } catch {}
    };

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);

    try {
      synth.cancel();
      synth.speak(utterance);
      options.onStart?.();
    } catch {
      finish(false);
    }
  };

  if (synth.getVoices().length > 0) {
    speakWeb();
  } else {
    const handler = () => {
      synth.removeEventListener('voiceschanged', handler);
      speakWeb();
    };
    synth.addEventListener('voiceschanged', handler);
    setTimeout(() => {
      synth.removeEventListener('voiceschanged', handler);
      speakWeb();
    }, 350);
  }
}
