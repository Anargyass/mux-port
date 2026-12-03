/**
 * Aturan misi CDMA. Fungsi murni.
 *
 * Model game: beberapa petugas mengirim satu bit pada waktu dan frekuensi yang sama. Sinyalnya BERTUMPUK (dijumlahkan).
 * Penerima mengalikan jumlah itu dengan kode seorang petugas lalu menjumlahkannya (korelasi): tandanya adalah bit petugas itu.
 * Pengirim dianggap sinkron.
 */
import type { Outcome } from '../../core/game';
import { createRng, pick, shuffle } from '../../core/random';
import { makeScore } from '../../core/score';
import { joinNames } from '../../core/text';

export type Code = readonly number[];
/** Tebakan pemain: bit 1, bit 0, atau tidak ada yang mengirim. */
export type Guess = '1' | '0' | 'diam';

export interface CdmaScenario {
  seed: number;
  /** kbps */
  dataRate: number;
  /** kcps */
  chipRate: number;
  users: string[];
  /** Kartu kode: yang ortogonal, satu kembaran, dan satu yang tidak ortogonal. */
  codes: Code[];
}

export interface CdmaInput {
  /** Jumlah chip per bit yang dikunci pemain. */
  length: number | null;
  locks: number;
  hintsUsed: number;
  /** Indeks kartu kode tiap petugas. */
  assign: (number | null)[];
  /** Satu tebakan per baris penerima. */
  guesses: (Guess | null)[];
  opened: boolean;
  /** Bertambah setelah tebakan salah; bit yang dikirim ikut berubah. */
  attempt: number;
}

/**
 * jernih = kodenya ortogonal terhadap semua kode lain
 * bocor  = ada kode lain yang tidak ortogonal
 * bentrok = ada petugas lain dengan kode yang sama
 * geser  = panjang kode yang dikunci salah, batas bit tidak pas
 */
export type UserStatus = 'diam' | 'jernih' | 'bocor' | 'bentrok' | 'geser';

export interface Receiver {
  name: string;
  /** Indeks petugas, atau null untuk kode cadangan yang tidak dipakai siapa pun. */
  user: number | null;
  code: Code;
  /** Sinyal jumlah dikali kode, per chip. */
  products: number[];
  correlation: number;
  truth: Guess;
}

export interface CdmaResult extends Outcome {
  statuses: UserStatus[];
  /** Sinyal yang benar-benar ada di udara: jumlah semua pengirim. */
  sum: number[];
  /** Muncul setelah semua kode bersih. */
  receivers: Receiver[];
  correct: boolean[];
}

export const dot = (a: Code, b: Code): number => a.reduce((n, x, i) => n + x * b[i]!, 0);

/** Kode Walsh (baris matriks Hadamard) tanpa baris pertama yang semuanya +. */
export function walsh(length: number): Code[] {
  let rows: number[][] = [[1]];
  while (rows.length < length) rows = [...rows.map((r) => [...r, ...r]), ...rows.map((r) => [...r, ...r.map((x) => -x)])];
  return rows.slice(1);
}

export const processingGain = (s: CdmaScenario): number => s.chipRate / s.dataRate;

const same = (a: Code, b: Code) => a.every((x, i) => x === b[i]);

export function createScenario(seed: number): CdmaScenario {
  const rng = createRng(seed);
  const length = pick(rng, [4, 8]);
  const dataRate = pick(rng, [8, 10, 16, 20, 25]);
  const good = shuffle(rng, walsh(length)).slice(0, length === 4 ? 3 : 4);
  // Kode cacat: satu chip dibalik, sehingga tidak lagi ortogonal terhadap kode mana pun.
  const bad = good[0]!.map((x, i) => (i === length - 1 ? -x : x));
  return {
    seed, dataRate, chipRate: dataRate * length,
    users: ['Andi', 'Bima', 'Citra'].slice(0, length === 4 ? 2 : 3),
    codes: shuffle(rng, [...good, bad, [...good[1]!]]),
  };
}

export const initialInput = (s: CdmaScenario): CdmaInput => ({
  length: null, locks: 0, hintsUsed: 0, assign: s.users.map(() => null),
  guesses: Array(s.users.length + 1).fill(null), opened: false, attempt: 0,
});

/** Bit tiap petugas (+1 = bit 1, -1 = bit 0). Berganti setelah tebakan salah. */
export function bitsFor(s: CdmaScenario, attempt: number): number[] {
  const rng = createRng(s.seed * 101 + attempt * 7919);
  return s.users.map(() => (rng() < 0.5 ? 1 : -1));
}

export function checkLength(value: number | null): string | null {
  if (value === null || !Number.isInteger(value) || value < 1) return 'Jumlah chip harus bilangan bulat, misalnya 16.';
  return value > 1024 ? 'Terlalu panjang. Paling banyak 1024 chip.' : null;
}

/** Memasang kartu kode; satu kartu hanya untuk satu petugas. Tebakan lama dihapus, dan jawaban yang sudah dibuka tidak berlaku lagi. */
export const assignCode = (input: CdmaInput, user: number | null, card: number): CdmaInput => ({
  ...input,
  assign: input.assign.map((c, i) => (i === user ? card : c === card ? null : c)),
  guesses: input.guesses.map(() => null),
  opened: false,
  attempt: input.attempt + (input.opened ? 1 : 0),
});

export const nextBits = (input: CdmaInput): CdmaInput => ({
  ...input, attempt: input.attempt + 1, guesses: input.guesses.map(() => null), opened: false,
});

export function evaluate(s: CdmaScenario, input: CdmaInput): CdmaResult {
  const length = processingGain(s);
  const code = (i: number): Code | null => (input.assign[i] == null ? null : s.codes[input.assign[i]!]!);
  const bits = bitsFor(s, input.attempt);
  const ready = input.length === length;

  const sum = Array.from({ length }, (_, k) => s.users.reduce((n, _, i) => n + (code(i)?.[k] ?? 0) * bits[i]!, 0));

  const statuses = s.users.map((_, i): UserStatus => {
    const own = code(i);
    if (!own) return 'diam';
    if (!ready) return 'geser';
    const others = s.users.map((_, j) => (j === i ? null : code(j))).filter((c) => c !== null);
    if (others.some((c) => same(c, own))) return 'bentrok';
    return others.some((c) => dot(c, own) !== 0) ? 'bocor' : 'jernih';
  });

  const clean = ready && statuses.every((x) => x === 'jernih');
  const receivers: Receiver[] = [];
  if (clean) {
    const used = s.users.map((_, i) => code(i)!);
    // Kode cadangan: ortogonal terhadap semua kode yang sedang dipakai.
    const spare = walsh(length).find((c) => used.every((u) => dot(u, c) === 0))!;
    const add = (name: string, user: number | null, c: Code, truth: Guess) => {
      const products = sum.map((v, k) => v * c[k]!);
      receivers.push({ name, user, code: c, products, correlation: products.reduce((a, b) => a + b, 0), truth });
    };
    s.users.forEach((name, i) => add(name, i, code(i)!, bits[i]! > 0 ? '1' : '0'));
    add('Kode cadangan', null, spare, 'diam');
  }

  const correct = receivers.map((r, i) => input.guesses[i] === r.truth);
  const passed = clean && input.opened && correct.every(Boolean);
  return {
    statuses, sum, receivers, correct, passed,
    ...explain(s, input, statuses, clean, correct, passed),
    score: passed ? makeScore(50 - 25 * input.attempt, input.locks, input.hintsUsed, input.locks === 1 && input.attempt === 0) : null,
  };
}

function explain(
  s: CdmaScenario, input: CdmaInput, statuses: UserStatus[], clean: boolean, correct: boolean[], passed: boolean,
): Pick<Outcome, 'reason' | 'tone'> {
  const names = (x: UserStatus) => joinNames(s.users.filter((_, i) => statuses[i] === x));
  if (passed) return { reason: 'Semua bit terbaca, padahal dikirim bersamaan di frekuensi yang sama.', tone: 'good' };
  if (input.length === null) return { reason: 'Hitung dulu berapa chip untuk satu bit, supaya penerima tahu batasnya.', tone: 'info' };
  if (input.length !== processingGain(s))
    return { reason: `Penerima memotong sinyal tiap ${input.length} chip, tetapi batas bitnya tidak di sana. Hitung lagi.`, tone: 'bad' };
  if (statuses.includes('bentrok')) return { reason: `${names('bentrok')} memakai kode yang sama, jadi penerima tidak bisa membedakannya.`, tone: 'bad' };
  if (statuses.includes('bocor')) return { reason: `Kode ${names('bocor')} tidak ortogonal (hasil kali per chip tidak berjumlah nol), jadi sinyalnya saling bocor.`, tone: 'warn' };
  if (!clean) return { reason: 'Seret satu kartu kode ke setiap petugas.', tone: 'info' };
  if (input.opened) {
    const wrong = correct.filter((c) => !c).length;
    return { reason: `${wrong} tebakan salah. Positif berarti 1, negatif berarti 0, nol berarti diam, tidak ada pengirim.`, tone: 'bad' };
  }
  return { reason: 'Jumlahkan tiap baris hasil kali. Positif = bit 1, negatif = bit 0, nol = diam (tidak ada pengirim).', tone: 'info' };
}
