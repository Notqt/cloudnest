let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  endFreq: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine'
): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {}
}

export const soundFx = {
  pinTap: () => playTone(520, 680, 0.07, 0.045, 'triangle'),
  openSheet: () => playTone(440, 620, 0.11, 0.05, 'sine'),
  closeSheet: () => playTone(560, 360, 0.09, 0.04, 'sine'),
  pickupPet: () => playTone(460, 740, 0.12, 0.05, 'triangle'),
  dropPet: () => playTone(640, 390, 0.1, 0.045, 'triangle'),
  shutter: () => {
    playTone(920, 260, 0.055, 0.08, 'square');
    setTimeout(() => playTone(380, 520, 0.08, 0.04, 'triangle'), 60);
  },
  celebrate: () => {
    playTone(523.25, 523.25, 0.11, 0.05, 'triangle');
    setTimeout(() => playTone(659.25, 659.25, 0.11, 0.05, 'triangle'), 90);
    setTimeout(() => playTone(783.99, 987.77, 0.16, 0.055, 'triangle'), 180);
  },
};
