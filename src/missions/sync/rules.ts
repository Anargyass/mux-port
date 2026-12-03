/**
 * Aturan misi Sync TDM. Fungsi murni.
 *
 * Model game: setiap maskapai = satu sumber data, setiap pesawat = satu potong pesan (satu huruf).
 * Waktu di runway dibagi menjadi slot. Susunan slot (frame) diulang terus, dan setiap slot sudah dipesan:
 * kalau pemiliknya tidak punya data, slot tetap lewat kosong.
 * Satuan waktu = waktu satu sumber menghasilkan satu potong pesan. Bit penanda frame diabaikan.
 */
import type { Outcome } from '../../core/game';
import { createRng, pick, randInt, shuffle } from '../../core/random';
import { makeScore } from '../../core/score';
import { joinNames } from '../../core/text';

export interface SyncScenario {
  seed: number;
  /** kbps, sama untuk semua sumber */
  rate: number;
  sources: { name: string; message: string; /** Mulai mengirim pada waktu ini. */ start: number }[];
}

export interface SyncInput {
  /** Laju link yang dikunci, kbps. */
  link: number | null;
  locks: number;
  hintsUsed: number;
  /** Satu frame: pemilik tiap slot, dari depan ke belakang. */
  frame: number[];
}

export type SourceStatus = 'lancar' | 'antre' | 'terlantar';

export interface Slot {
  t: number;
  owner: number;
  /** null = slot lewat kosong. */
  letter: string | null;
}

export interface SyncResult extends Outcome {
  statuses: SourceStatus[];
  slots: Slot[];
  received: string[];
  /** Slot terpakai selama semua sumber punya kesempatan mengirim, 0-1. */
  utilisation: number;
}

export const MAX_SLOTS = 6;
/** Panjang pengamatan; cukup untuk seluruh pesan. */
export const HORIZON = 11;
const NAMES = ['Elang', 'Camar', 'Nuri', 'Pipit'];
const MESSAGES = ['BAGASI', 'PINTU7', 'TUNGGU', 'HANGAR', 'CUACA5', 'SIAP24'];

export const requiredLink = (s: SyncScenario): number => s.sources.length * s.rate;

export function createScenario(seed: number): SyncScenario {
  const rng = createRng(seed);
  const n = randInt(rng, 3, 4);
  const messages = shuffle(rng, MESSAGES);
  const late = randInt(rng, 0, n - 1);
  return {
    seed, rate: pick(rng, [32, 48, 64, 96, 128]),
    sources: NAMES.slice(0, n).map((name, i) => ({ name, message: messages[i]!, start: i === late ? 3 : 0 })),
  };
}

export const initialInput = (): SyncInput => ({ link: null, locks: 0, hintsUsed: 0, frame: [] });

export function checkLink(s: SyncScenario, value: number | null): string | null {
  if (value === null || !Number.isFinite(value) || value <= 0) return 'Isi laju link dengan angka, misalnya 500.';
  if (value < s.rate) return `Terlalu lambat. Satu sumber saja butuh ${s.rate} kbps.`;
  return value > s.rate * 10 ? `Link paling cepat di bandara ini ${s.rate * 10} kbps.` : null;
}

/** Menaruh pemilik di slot ke-`at`; di luar ujung berarti slot baru. */
export function placeSlot(input: SyncInput, owner: number, at: number): SyncInput {
  const frame = [...input.frame];
  frame[Math.min(at, frame.length)] = owner;
  return { ...input, frame: frame.slice(0, MAX_SLOTS) };
}

export const removeSlot = (input: SyncInput, at: number): SyncInput =>
  ({ ...input, frame: input.frame.filter((_, i) => i !== at) });

export function evaluate(s: SyncScenario, input: SyncInput): SyncResult {
  const { link, frame } = input;
  const running = link !== null && frame.length > 0;
  const slots: Slot[] = [];
  const sent = s.sources.map(() => 0);
  if (running) {
    const length = s.rate / link;
    for (let j = 0; j * length < HORIZON; j++) {
      const t = j * length;
      const owner = frame[j % frame.length]!;
      const source = s.sources[owner]!;
      const next = sent[owner]!;
      const ready = next < source.message.length && source.start + next <= t + 1e-9;
      if (ready) sent[owner] = next + 1;
      slots.push({ t, owner, letter: ready ? source.message[next]! : null });
    }
  }

  const statuses = s.sources.map((_, i): SourceStatus => {
    const own = frame.filter((o) => o === i).length;
    if (!running || !own) return 'terlantar';
    // Jatah sumber = bagiannya di frame x laju link.
    return own * link >= frame.length * s.rate - 1e-9 ? 'lancar' : 'antre';
  });

  const passed = statuses.every((x) => x === 'lancar');
  const busy = slots.filter((x) => x.t < 6);
  return {
    statuses, slots, passed,
    received: s.sources.map((x, i) => x.message.slice(0, sent[i])),
    utilisation: busy.length ? busy.filter((x) => x.letter).length / busy.length : 0,
    ...explain(s, input, statuses, passed),
    score: passed ? makeScore((50 * requiredLink(s)) / link!, input.locks, input.hintsUsed, link === requiredLink(s)) : null,
  };
}

function explain(s: SyncScenario, input: SyncInput, statuses: SourceStatus[], passed: boolean): Pick<Outcome, 'reason' | 'tone'> {
  const names = (x: SourceStatus) => joinNames(s.sources.filter((_, i) => statuses[i] === x).map((c) => c.name));
  const late = s.sources.find((x) => x.start > 0)!.name;
  if (passed) return { reason: `Semua pesan utuh. Saat ${late} sepi, slotnya tetap lewat kosong karena sudah dipesan.`, tone: 'good' };
  if (input.link === null) return { reason: 'Hitung dulu laju link yang cukup untuk semua maskapai.', tone: 'info' };
  if (!input.frame.length) return { reason: 'Seret maskapai ke slot. Susunan ini diulang terus sebagai satu frame.', tone: 'info' };
  if (input.link < requiredLink(s) && !statuses.includes('terlantar'))
    return { reason: 'Data masuk lebih cepat daripada laju link, jadi antrean terus bertambah. Hitung lagi.', tone: 'bad' };
  if (statuses.includes('terlantar'))
    return { reason: `${names('terlantar')} tidak punya slot, jadi pesannya tidak pernah berangkat.`, tone: input.frame.length < s.sources.length ? 'warn' : 'bad' };
  const doubled = joinNames(s.sources.filter((_, i) => input.frame.filter((o) => o === i).length > 1).map((x) => x.name));
  return { reason: `Slot tambahan untuk ${doubled} membuat giliran ${names('antre')} datang terlalu jarang.`, tone: 'warn' };
}
