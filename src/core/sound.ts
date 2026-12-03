/** Bunyi pendek yang dibuat kode, tanpa file suara. Bisa dibisukan, dan pilihannya diingat. */
const KEY = 'mux-port-bisu';
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* memori */ }

let audio: AudioContext | null = null;

function note(frequency: number, at: number, length: number, type: OscillatorType = 'sine', volume = 0.07): void {
  if (!audio) return;
  const start = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
}

const CUES = {
  clear: () => { note(660, 0, 0.16); note(990, 0.08, 0.22); },
  broken: () => { note(150, 0, 0.2, 'sawtooth', 0.03); note(141, 0, 0.2, 'sawtooth', 0.03); },
  landing: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.11, 0.35)),
};

export function play(cue: keyof typeof CUES): void {
  if (muted) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    CUES[cue]();
  } catch { /* browser tanpa Web Audio: main tanpa suara */ }
}

export const isMuted = (): boolean => muted;

export function setMuted(value: boolean): void {
  muted = value;
  try { localStorage.setItem(KEY, value ? '1' : '0'); } catch { /* memori */ }
}

/**
 * Memilih bunyi dari perubahan hasil: sinyal jernih bertambah, hasil menjadi rusak, atau lulus.
 * `trouble` = kalimat sebab kerusakan, kosong kalau tidak rusak.
 */
export function createFeedback(): (clear: number, trouble: string, passed: boolean) => void {
  let before = { clear: 0, trouble: '' };
  return (clear, trouble, passed) => {
    if (passed) play('landing');
    else if (clear > before.clear) play('clear');
    else if (trouble && trouble !== before.trouble) play('broken');
    before = { clear, trouble };
  };
}
