/**
 * Aturan misi WDM. Fungsi murni.
 *
 * Model game: beberapa laser dengan panjang gelombang berbeda berjalan bersamaan di SATU serat optik.
 * λ = c / f. Di ujung, filter hanya meloloskan satu panjang gelombang. Filter meleset = data hilang, bukan antre.
 */
import type { Outcome } from '../../core/game';
import { createRng, randInt, shuffle } from '../../core/random';
import { makeScore } from '../../core/score';
import { joinNames } from '../../core/text';

export interface WdmScenario {
  seed: number;
  servers: { name: string; message: string }[];
  /** Kartu laser, THz. Satu kartu kembar dengan kartu lain. */
  lasers: number[];
  /** Kartu filter, nm (dibulatkan). Satu tidak cocok dengan laser mana pun. */
  filters: number[];
  /** Laser yang panjang gelombangnya harus dihitung pemain, THz. */
  reference: number;
}

export interface WdmInput {
  /** λ yang dikunci pemain, nm. */
  lambda: number | null;
  locks: number;
  hintsUsed: number;
  /** Indeks kartu laser dan filter tiap server. */
  lasers: (number | null)[];
  filters: (number | null)[];
  /** Berapa kali memasang filter yang meleset. */
  misses: number;
}

/**
 * mati = belum ada laser, bentrok = dua laser di λ sama, hilang = tidak ada cahaya yang lolos filter,
 * tertukar = filter meloloskan data server lain
 */
export type ServerStatus = 'mati' | 'bentrok' | 'hilang' | 'tertukar' | 'jernih';

export interface WdmResult extends Outcome {
  ready: boolean;
  statuses: ServerStatus[];
  /** Untuk tiap penerima: server yang cahayanya lolos filter. */
  sources: number[][];
  received: string[];
}

const LASERS = [187.5, 189, 190.5, 192, 193.5, 195, 196.5, 198, 200];
const SERVERS = [['Peta', 'PETA RUTE'], ['Cuaca', 'HUJAN 5KM'], ['Kamera', 'GERBANG 4'], ['Tiket', 'KURSI 12A']] as const;

/** λ (nm) dari f (THz): c / f dengan c = 3 x 10^8 m/s. */
export const wavelength = (thz: number): number => 300000 / thz;
const matches = (thz: number, nm: number) => Math.abs(wavelength(thz) - nm) <= 1;

export function createScenario(seed: number): WdmScenario {
  const rng = createRng(seed);
  const n = randInt(rng, 3, 4);
  const chosen = shuffle(rng, LASERS).slice(0, n + 1);
  const active = chosen.slice(0, n);
  return {
    seed,
    servers: SERVERS.slice(0, n).map(([name, message]) => ({ name, message })),
    lasers: shuffle(rng, [...active, active[0]!]),
    filters: shuffle(rng, chosen.map((f) => Math.round(wavelength(f)))),
    reference: active[randInt(rng, 0, n - 1)]!,
  };
}

export const initialInput = (s: WdmScenario): WdmInput => ({
  lambda: null, locks: 0, hintsUsed: 0, lasers: s.servers.map(() => null), filters: s.servers.map(() => null), misses: 0,
});

export function checkLambda(value: number | null): string | null {
  if (value === null || !Number.isFinite(value) || value <= 0) return 'Isi panjang gelombang dengan angka, misalnya 1300.';
  return value < 100 || value > 10000 ? 'Serat optik memakai cahaya sekitar seribu nanometer lebih. Periksa satuannya.' : null;
}

const move = (list: (number | null)[], server: number | null, card: number) =>
  list.map((c, i) => (i === server ? card : c === card ? null : c));

/** Laser dan filter yang tidak cocok dihitung meleset, mana pun yang dipasang lebih dulu. */
export function placeLaser(s: WdmScenario, input: WdmInput, server: number | null, card: number): WdmInput {
  const filter = server === null ? null : input.filters[server];
  const missed = filter != null && input.lasers[server!] !== card && !matches(s.lasers[card]!, s.filters[filter]!);
  return { ...input, lasers: move(input.lasers, server, card), misses: input.misses + (missed ? 1 : 0) };
}

export function placeFilter(s: WdmScenario, input: WdmInput, server: number | null, card: number): WdmInput {
  const laser = server === null ? null : input.lasers[server];
  const missed = laser != null && input.filters[server!] !== card && !matches(s.lasers[laser]!, s.filters[card]!);
  return { ...input, filters: move(input.filters, server, card), misses: input.misses + (missed ? 1 : 0) };
}

export function evaluate(s: WdmScenario, input: WdmInput): WdmResult {
  const ready = input.lambda !== null && Math.abs(input.lambda - wavelength(s.reference)) <= 1;
  const laser = (i: number) => (input.lasers[i] == null ? null : s.lasers[input.lasers[i]!]!);
  const sources = s.servers.map((_, j) => {
    const filter = input.filters[j];
    return filter == null ? [] : s.servers.map((_, i) => i).filter((i) => laser(i) !== null && matches(laser(i)!, s.filters[filter]!));
  });
  const statuses = s.servers.map((_, i): ServerStatus => {
    if (laser(i) === null) return 'mati';
    if (s.servers.some((_, j) => j !== i && laser(j) === laser(i))) return 'bentrok';
    if (!sources[i]!.length) return 'hilang';
    return sources[i]!.includes(i) ? 'jernih' : 'tertukar';
  });
  const received = sources.map((from) => {
    if (!from.length) return '';
    const a = s.servers[from[0]!]!.message;
    const b = from.length > 1 ? s.servers[from[1]!]!.message : a;
    return [...a].map((c, k) => (k % 2 ? b[k] ?? '#' : c)).join('');
  });
  const passed = ready && statuses.every((x) => x === 'jernih');
  const why = explain(s, input, statuses, sources, ready, passed);
  // Hitungan salah disebut segera, di samping masalah lain yang sedang terjadi.
  if (input.lambda !== null && !ready) Object.assign(why, { reason: `${why.reason} Hitungan λ belum tepat.`, tone: 'bad' });
  return {
    ready, statuses, sources, received, passed, ...why,
    score: passed ? makeScore(50 - 10 * input.misses, input.locks, input.hintsUsed, input.locks === 1) : null,
  };
}

function explain(
  s: WdmScenario, input: WdmInput, statuses: ServerStatus[], sources: number[][], ready: boolean, passed: boolean,
): Pick<Outcome, 'reason' | 'tone'> {
  const names = (x: ServerStatus) => joinNames(s.servers.filter((_, i) => statuses[i] === x).map((c) => c.name));
  if (passed) return { reason: 'Semua data lewat bersamaan di satu serat, masing-masing dengan panjang gelombangnya sendiri.', tone: 'good' };
  if (statuses.includes('bentrok'))
    return { reason: `Laser ${names('bentrok')} sama panjang gelombangnya, jadi datanya bercampur di serat.`, tone: 'bad' };
  if (statuses.includes('mati')) return { reason: 'Pasang satu laser untuk setiap server. Semuanya masuk ke satu serat.', tone: 'info' };
  if (input.lambda === null) return { reason: 'Cahaya sudah lewat, tetapi belum ada filter. Hitung panjang gelombangnya dulu.', tone: 'info' };
  if (!ready) return { reason: 'Cahaya sudah lewat, tetapi filternya belum bisa dibuka.', tone: 'bad' };
  if (statuses.includes('tertukar')) {
    const i = statuses.indexOf('tertukar');
    return { reason: `Filter ${s.servers[i]!.name} meloloskan cahaya ${s.servers[sources[i]![0]!]!.name}. Data yang tiba milik server lain.`, tone: 'warn' };
  }
  const missed = s.servers.filter((_, i) => statuses[i] === 'hilang' && input.filters[i] !== null).map((x) => x.name);
  if (missed.length) return { reason: `Filter ${joinNames(missed)} meleset, jadi cahayanya tertahan dan datanya hilang.`, tone: 'bad' };
  return { reason: 'Pasang filter yang cocok. Ingat: frekuensi lebih tinggi berarti panjang gelombang lebih pendek.', tone: 'info' };
}
