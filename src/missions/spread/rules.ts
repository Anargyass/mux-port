/**
 * Aturan misi Spread Spectrum (frequency hopping, FHSS). Fungsi murni.
 *
 * Model game: sinyal sempit melompat di pita yang jauh lebih lebar. Penerima harus memakai pola yang sama pada waktu
 * yang sama. Pengacau menutup satu kanal, yaitu kanal yang paling sering dipakai pemancar.
 * Jumlah lompatan per detik = 1000 / T (T dalam milidetik).
 */
import type { Outcome } from '../../core/game';
import { createRng, pick, randInt, shuffle } from '../../core/random';
import { makeScore } from '../../core/score';

export const CHANNELS = 8;
export const HOPS = 8;

export interface Pattern { name: string; /** Kanal (0-7) pada tiap lompatan. */ channels: number[] }

export interface SpreadScenario {
  seed: number;
  /** Lama menetap di satu kanal, ms. */
  dwell: number;
  message: string;
  patterns: Pattern[];
  /** Jam penerima terlambat sekian lompatan. */
  late: number;
}

export interface SpreadInput {
  /** Lompatan per detik yang dikunci. */
  rate: number | null;
  locks: number;
  hintsUsed: number;
  /** Pola pemancar dan penerima. */
  sender: number | null;
  receiver: number | null;
  /** Jam penerima dimajukan sekian lompatan. */
  shift: number;
}

export type HopStatus = 'jernih' | 'terganggu' | 'meleset' | 'kosong';

export interface SpreadResult extends Outcome {
  hops: { channel: number | null; listen: number | null; status: HopStatus }[];
  jammed: number | null;
  received: string;
  /** Jumlah kanal berbeda yang dipakai pemancar. */
  width: number;
  inStep: boolean;
}

const MESSAGES = ['TURUN350', 'BELOK090', 'RUNWAY24', 'ANGIN12K', 'SIAPNAIK'];

export const hopRate = (dwell: number): number => 1000 / dwell;

export function createScenario(seed: number): SpreadScenario {
  const rng = createRng(seed);
  const all = Array.from({ length: CHANNELS }, (_, i) => i);
  // Dua pola lebar yang tidak boleh sering bertemu walaupun digeser.
  const first = shuffle(rng, all);
  let second = shuffle(rng, all);
  const overlap = () => Math.max(...all.map((d) => first.filter((c, t) => c === second[(t + d) % HOPS]).length));
  while (overlap() > 3) second = shuffle(rng, all);
  const still = randInt(rng, 1, 6);
  const wide = shuffle(rng, [first, second]);
  return {
    seed, dwell: pick(rng, [2, 4, 5, 8, 10, 20, 25]), message: pick(rng, MESSAGES), late: randInt(rng, 2, 6),
    patterns: shuffle(rng, [
      { name: '', channels: wide[0]! }, { name: '', channels: wide[1]! },
      { name: '', channels: Array(HOPS).fill(still) },
      { name: '', channels: all.map((t) => still + (t % 2 ? 1 : 0)) },
    ]).map((p, i) => ({ ...p, name: `Pola ${'ABCD'[i]}` })),
  };
}

export const initialInput = (): SpreadInput => ({ rate: null, locks: 0, hintsUsed: 0, sender: null, receiver: null, shift: 0 });

export function checkRate(value: number | null): string | null {
  if (value === null || !Number.isFinite(value) || value <= 0) return 'Isi dengan angka, misalnya 30.';
  return value > 1000 ? 'Terlalu cepat. Pemancar ini paling banyak melompat 1000 kali per detik.' : null;
}

/** Pengacau memilih kanal yang paling sering dipakai; kalau semua sama, yang pertama. */
export function jammedChannel(channels: number[]): number {
  const count = (c: number) => channels.filter((x) => x === c).length;
  return channels.reduce((best, c) => (count(c) > count(best) ? c : best), channels[HOPS >> 1]!);
}

export function evaluate(s: SpreadScenario, input: SpreadInput): SpreadResult {
  const tx = input.sender === null ? null : s.patterns[input.sender]!.channels;
  const rx = input.receiver === null ? null : s.patterns[input.receiver]!.channels;
  const offset = (((input.shift - s.late) % HOPS) + HOPS) % HOPS;
  const jammed = tx ? jammedChannel(tx) : null;
  const hops = Array.from({ length: HOPS }, (_, t) => {
    const channel = tx?.[t] ?? null;
    const listen = rx?.[(t + offset) % HOPS] ?? null;
    const status: HopStatus = channel === null ? 'kosong' : channel === jammed ? 'terganggu' : channel === listen ? 'jernih' : 'meleset';
    return { channel, listen, status };
  });
  const received = hops.map((h, t) => (h.status === 'jernih' ? s.message[t] : h.status === 'terganggu' && h.channel === h.listen ? '#' : '·')).join('');
  const width = new Set(tx ?? []).size;
  const inStep = !!tx && !!rx && hops.every((h) => h.channel === h.listen);
  const good = hops.filter((h) => h.status === 'jernih').length;
  const clear = input.sender !== null && input.sender === input.receiver && good >= HOPS - 1;
  const exact = input.rate !== null && Math.abs(input.rate - hopRate(s.dwell)) < 0.01;
  const passed = clear && exact;

  const explain = (): Pick<Outcome, 'reason' | 'tone'> => {
    if (passed) return { reason: 'Pengacau hanya merusak satu lompatan. Pesannya masih terbaca.', tone: 'good' };
    if (!tx) return { reason: 'Pasang pola lompatan untuk pemancar.', tone: 'info' };
    if (width === 1) return { reason: 'Pemancar diam di satu kanal, jadi pengacau menutup semuanya.', tone: 'bad' };
    if (width <= 2) return { reason: 'Lompatannya hanya di pita sempit. Pengacau merusak separuh pesan.', tone: 'bad' };
    if (!rx) return { reason: 'Pemancar sudah melompat di pita lebar. Pasang juga pola untuk penerima.', tone: 'info' };
    if (input.sender !== input.receiver) return { reason: 'Pola penerima berbeda, jadi ia hanya menangkap potongan secara kebetulan.', tone: 'bad' };
    if (!inStep) return { reason: 'Polanya sama, tetapi jam penerima tidak sewaktu. Geser waktunya.', tone: 'warn' };
    if (input.rate === null) return { reason: 'Pesannya sudah terbaca. Hitung berapa kali sinyal berpindah kanal tiap detik.', tone: 'info' };
    return { reason: 'Pesannya terbaca.', tone: 'bad' };
  };
  const why = explain();
  // Hitungan salah disebut segera, di samping masalah lain yang sedang terjadi.
  if (input.rate !== null && !exact) Object.assign(why, { reason: `${why.reason} Jumlah lompatannya belum tepat.`, tone: 'bad' });

  return {
    hops, jammed, received, width, inStep, passed, ...why,
    score: passed ? makeScore(50, input.locks, input.hintsUsed, input.locks === 1) : null,
  };
}
