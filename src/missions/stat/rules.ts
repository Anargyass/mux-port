/**
 * Aturan misi Stat TDM. Fungsi murni.
 *
 * Model game: slot tidak dipesan. Siapa pun yang punya data memakai slot berikutnya, jadi tiap slot harus membawa alamat.
 * Data yang belum dapat slot menunggu di buffer (apron). Buffer penuh = data baru hilang.
 * Utilisasi = slot terpakai / semua slot x 100%. Alamat ikut memakan sebagian isi slot.
 */
import type { Outcome } from '../../core/game';
import { createRng, randInt, shuffle } from '../../core/random';
import { makeScore } from '../../core/score';

export interface StatScenario {
  seed: number;
  names: string[];
  /** Daya tampung buffer di akhir tiap frame. */
  buffer: number;
  /** traffic[frame] = daftar sumber yang mengirim satu paket. */
  traffic: number[][];
}

export interface StatInput {
  /** Slot per frame. */
  slots: number;
  /** Utilisasi yang dikunci pemain, persen. */
  answer: number | null;
  locks: number;
  hintsUsed: number;
  /** Uji jam sibuk: semua sumber mengirim terus. */
  rush: boolean;
}

export interface FrameResult {
  arrivals: number[];
  /** Isi tiap slot: alamat sumber, atau null kalau kosong. */
  sent: (number | null)[];
  /** Isi buffer setelah frame lewat. */
  waiting: number[];
  lost: number[];
}

export interface StatResult extends Outcome {
  frames: FrameResult[];
  used: number;
  total: number;
  lost: number;
}

const NAMES = ['Elang', 'Camar', 'Nuri', 'Pipit'];
export const FRAMES = 8;
/** Sampai seperti ini pembulatan jawaban masih dianggap tepat. */
const TOLERANCE = 0.6;

export function simulate(traffic: number[][], slots: number, buffer: number): FrameResult[] {
  let queue: number[] = [];
  return traffic.map((arrivals) => {
    queue = [...queue, ...arrivals];
    const sent = Array.from({ length: slots }, (_, i) => queue[i] ?? null);
    queue = queue.slice(slots);
    const lost = queue.slice(buffer);
    queue = queue.slice(0, buffer);
    return { arrivals, sent, waiting: queue, lost };
  });
}

/** Semua paket terkirim: tidak ada yang hilang dan tidak ada yang tertinggal di buffer. */
const complete = (frames: FrameResult[]): boolean =>
  frames.every((f) => !f.lost.length) && !frames[frames.length - 1]!.waiting.length;

export const bestSlots = (s: StatScenario): number => {
  let k = 1;
  while (!complete(simulate(s.traffic, k, s.buffer))) k++;
  return k;
};

export const utilisation = (used: number, total: number): number => (total ? (used / total) * 100 : 0);

export function createScenario(seed: number): StatScenario {
  const rng = createRng(seed);
  const names = NAMES;
  const all = names.map((_, i) => i);
  for (;;) {
    const peak = randInt(rng, 1, 4);
    const traffic = Array.from({ length: FRAMES }, (_, f) =>
      f === peak ? all : shuffle(rng, all).slice(0, randInt(rng, 0, f === FRAMES - 1 ? 2 : 3)).sort());
    const s = { seed, names, buffer: randInt(rng, 2, 3), traffic };
    const k = bestSlots(s);
    if (k === 2 || k === 3) return s;
  }
}

export const initialInput = (s: StatScenario): StatInput =>
  ({ slots: s.names.length, answer: null, locks: 0, hintsUsed: 0, rush: false });

export function checkAnswer(value: number | null): string | null {
  if (value === null || !Number.isFinite(value) || value < 0) return 'Isi dengan angka, misalnya 40.';
  return value > 100 ? 'Utilisasi paling tinggi 100%.' : null;
}

export function evaluate(s: StatScenario, input: StatInput): StatResult {
  const everyone = s.names.map((_, i) => i);
  const frames = simulate(input.rush ? s.traffic.map(() => everyone) : s.traffic, input.slots, s.buffer);
  const used = frames.flatMap((f) => f.sent).filter((x) => x !== null).length;
  const total = frames.length * input.slots;
  const lost = frames.reduce((n, f) => n + f.lost.length, 0);
  const left = frames[frames.length - 1]!.waiting.length;
  const best = bestSlots(s);
  const exact = input.answer !== null && Math.abs(input.answer - utilisation(used, total)) <= TOLERANCE;
  const passed = !input.rush && !lost && !left && input.slots === best && exact;

  const explain = (): Pick<Outcome, 'reason' | 'tone'> => {
    if (input.rush && lost)
      return { reason: `Semua ramai terus: ${s.names.length} paket datang tiap frame, hanya ${input.slots} yang berangkat. Buffer penuh dan ${lost} paket hilang.`, tone: 'bad' };
    if (input.rush) return { reason: 'Semua ramai dan tetap muat, karena slotnya sebanyak sumbernya. Hematnya hilang.', tone: 'warn' };
    if (lost) return { reason: `Buffer hanya muat ${s.buffer} paket, jadi ${lost} paket hilang. Tambah slot.`, tone: 'bad' };
    if (left) return { reason: `${left} paket masih menunggu di buffer setelah frame terakhir. Tambah slot.`, tone: 'warn' };
    if (input.slots > best) return { reason: 'Semua terkirim, tetapi banyak slot lewat kosong. Coba kurangi slotnya.', tone: 'warn' };
    if (passed) return { reason: 'Semua terkirim dengan slot lebih sedikit: alamat menandai pemilik paket, dan buffer menampung saat ramai.', tone: 'good' };
    if (input.answer === null) return { reason: 'Slotnya pas. Sekarang hitung berapa persen slot yang terpakai.', tone: 'info' };
    return { reason: 'Slotnya pas, tetapi persennya belum tepat. Hitung slot berisi dan semua slot.', tone: 'bad' };
  };

  return {
    frames, used, total, lost, passed, ...explain(),
    score: passed ? makeScore(50, input.locks, input.hintsUsed, input.locks === 1) : null,
  };
}
