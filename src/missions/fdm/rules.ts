/**
 * Aturan misi FDM. Fungsi murni: tanpa DOM, tanpa Three.js.
 *
 * Model game: menara mengirim instruksi ke semua pesawat SEKALIGUS lewat satu media (udara).
 * Setiap pesawat mendengar satu kanal frekuensi. Kanal yang bertumpuk merusak pesan keduanya.
 */
import { formatNumber } from '../../core/number';
import { createRng, pick, randInt, shuffle } from '../../core/random';

/** Posisi kanal bergerak per 5 kHz. */
export const STEP = 5;
export const MAX_RENT = 600;

export interface FdmChannel {
  callsign: string;
  message: string;
}

export interface FdmScenario {
  seed: number;
  channels: FdmChannel[];
  /** Lebar tiap kanal (kHz). */
  width: number;
  /** Guard band minimum di antara dua kanal (kHz). */
  guard: number;
}

export interface FdmInput {
  /** Lebar pita yang sudah dikunci (kHz); null = belum menyewa. */
  rented: number | null;
  /** Berapa kali pemain menyewa pita. */
  rentCount: number;
  hintsUsed: number;
  /** Tepi kiri tiap kanal di dalam pita sewa (kHz); null = belum dipasang. */
  positions: (number | null)[];
}

/**
 * jernih  = pesan utuh
 * derau   = celah kurang dari guard band, sinyal bocor
 * rusak   = pita bertumpuk, dua pesan tercampur
 * diam    = belum punya kanal
 * terpotong = sebagian kanal di luar pita sewa
 */
export type SignalStatus = 'jernih' | 'derau' | 'rusak' | 'diam' | 'terpotong';

export interface SignalResult {
  status: SignalStatus;
  /** Indeks kanal lain yang mengganggu. */
  interferers: number[];
  /** 0 = tidak terganggu, 1 = terganggu penuh. */
  severity: number;
  /** Teks yang benar-benar diterima pesawat. */
  received: string;
}

/** Ruang antara dua kanal yang bersebelahan, untuk digambar di panel. */
export interface Gap {
  from: number;
  to: number;
  kind: 'cukup' | 'kurang' | 'tumpuk';
}

export interface FdmEvent {
  /** Detik sejak pesan dikirim. */
  t: number;
  type: 'kirim' | 'terima' | 'mendarat';
  channel: number;
}

export interface FdmScore {
  total: number;
  stars: 1 | 2 | 3;
  efficiency: number;
  calculation: number;
  independence: number;
}

export interface FdmResult {
  signals: SignalResult[];
  gaps: Gap[];
  passed: boolean;
  /** Satu kalimat sebab untuk pemain. */
  reason: string;
  /** Urutan kejadian: semua pesan dikirim dan diterima serentak. */
  events: FdmEvent[];
  /** Hanya terisi kalau lulus. */
  score: FdmScore | null;
}

const MESSAGES = [
  'TURUN KE 2000 KAKI',
  'BELOK KIRI KE 270',
  'IZIN MENDARAT DI 09',
  'KURANGI LAJU KE 160',
  'TURUNKAN RODA UTAMA',
  'LURUSKAN KE LANDASAN',
];

export function createScenario(seed: number): FdmScenario {
  const rng = createRng(seed);
  const n = randInt(rng, 3, 5);
  const width = pick(rng, [20, 25, 30, 40]);
  const guard = pick(rng, [5, 10]);
  const numbers = shuffle(rng, [104, 217, 328, 451, 506, 639, 742, 865]);
  const messages = shuffle(rng, MESSAGES);
  return {
    seed,
    width,
    guard,
    channels: Array.from({ length: n }, (_, i) => ({ callsign: `MX-${numbers[i]}`, message: messages[i]! })),
  };
}

export const initialInput = (s: FdmScenario): FdmInput => ({
  rented: null,
  rentCount: 0,
  hintsUsed: 0,
  positions: s.channels.map(() => null),
});

/** B_total = N x B + (N - 1) x guard. */
export const requiredBandwidth = (s: FdmScenario): number =>
  s.channels.length * s.width + (s.channels.length - 1) * s.guard;

/** Berapa kanal yang muat di pita ini kalau disusun rapat dengan guard band. */
export const capacity = (s: FdmScenario, rented: number): number =>
  Math.min(s.channels.length, Math.floor((rented + s.guard) / (s.width + s.guard)));

/** null kalau boleh disewa, atau alasan penolakan. */
export function checkRent(s: FdmScenario, value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) return 'Isi lebar pita dengan angka, misalnya 100.';
  if (value < s.width) return `Terlalu sempit. Satu kanal saja butuh ${s.width} kHz.`;
  if (value > MAX_RENT) return `Pita yang tersedia paling lebar ${MAX_RENT} kHz.`;
  return null;
}

/** Tepi kiri terbesar yang masih muat. */
export const maxPosition = (s: FdmScenario, rented: number): number => Math.floor((rented - s.width) / STEP) * STEP;

/** Membulatkan posisi seret ke kelipatan STEP di dalam pita. */
export const snapPosition = (s: FdmScenario, rented: number, kHz: number): number =>
  Math.min(maxPosition(s, rented), Math.max(0, Math.round(kHz / STEP) * STEP));

/** Menyewa pita baru: kanal yang tidak muat lagi dilepas. */
export function rent(s: FdmScenario, input: FdmInput, value: number): FdmInput {
  return {
    ...input,
    rented: value,
    rentCount: input.rentCount + 1,
    positions: input.positions.map((p) => (p !== null && p + s.width <= value ? p : null)),
  };
}

/** Mengganti sebagian huruf yang benar-benar berbeda, supaya gangguan selalu terlihat. */
function corrupt(own: string, replacement: (i: number) => string, share: number, salt: number): string {
  const chars = Array.from(own);
  const candidates = chars.map((_, i) => i).filter((i) => chars[i] !== ' ' && replacement(i) !== chars[i]);
  const count = Math.ceil(candidates.length * share);
  for (const i of shuffle(createRng(salt), candidates).slice(0, count)) chars[i] = replacement(i);
  return chars.join('');
}

/** Pesan yang rusak: sebagian huruf berasal dari pesan lain. */
const mixText = (own: string, other: string, share: number, salt: number): string =>
  corrupt(own, (i) => other[i % other.length]!, share, salt);

/** Pesan berderau: sebagian huruf hilang. */
const noisyText = (own: string, share: number, salt: number): string => corrupt(own, () => '░', share, salt);

function signalAt(s: FdmScenario, input: FdmInput, i: number): SignalResult {
  const own = s.channels[i]!.message;
  const salt = s.seed * 31 + i;
  const others = s.channels.map((_, j) => j).filter((j) => j !== i);

  // Belum menyewa pita: semua pesan dikirim di frekuensi yang sama.
  if (input.rented === null) {
    const next = s.channels[(i + 1) % s.channels.length]!.message;
    return { status: 'rusak', interferers: others, severity: 1, received: mixText(own, next, 0.6, salt) };
  }

  const pos = input.positions[i] ?? null;
  if (pos === null) return { status: 'diam', interferers: [], severity: 0, received: '' };

  let overlap = 0;
  let shortage = 0;
  let worst = -1;
  const overlapping: number[] = [];
  const leaking: number[] = [];
  for (const j of others) {
    const p = input.positions[j] ?? null;
    if (p === null) continue;
    const gap = Math.abs(p - pos) - s.width;
    if (gap < 0) {
      overlapping.push(j);
      if (-gap > overlap) [overlap, worst] = [-gap, j];
    } else if (gap < s.guard) {
      leaking.push(j);
      shortage = Math.max(shortage, s.guard - gap);
    }
  }

  if (overlapping.length) {
    const severity = overlap / s.width;
    const received = mixText(own, s.channels[worst]!.message, 0.25 + 0.35 * severity, salt);
    return { status: 'rusak', interferers: overlapping, severity, received };
  }
  if (pos < 0 || pos + s.width > input.rented) {
    const severity = Math.min(1, Math.max(-pos, pos + s.width - input.rented) / s.width);
    const keep = Math.max(1, Math.floor(own.length * (1 - severity)));
    return { status: 'terpotong', interferers: [], severity, received: `${own.slice(0, keep)}…` };
  }
  if (leaking.length) {
    const severity = shortage / s.guard;
    return { status: 'derau', interferers: leaking, severity, received: noisyText(own, 0.2 + 0.25 * severity, salt) };
  }
  return { status: 'jernih', interferers: [], severity: 0, received: own };
}

function gapsOf(s: FdmScenario, input: FdmInput): Gap[] {
  if (input.rented === null) return [];
  const lefts = input.positions.filter((p) => p !== null).sort((a, b) => a - b);
  return lefts.slice(1).map((next, i) => {
    const end = lefts[i]! + s.width;
    const kind = next < end ? 'tumpuk' : next - end < s.guard ? 'kurang' : 'cukup';
    return { from: Math.min(end, next), to: Math.max(end, next), kind };
  });
}

function scoreOf(s: FdmScenario, input: FdmInput): FdmScore {
  const efficiency = Math.round(50 * Math.min(1, requiredBandwidth(s) / input.rented!));
  const calculation = Math.max(0, 30 - 15 * Math.max(0, input.rentCount - 1));
  const independence = Math.max(0, 20 - 10 * input.hintsUsed);
  const total = efficiency + calculation + independence;
  // Tiga bintang hanya untuk hitungan yang tepat, bukan tebakan yang agak lebar. Satu petunjuk masih boleh.
  const exact = input.rented === requiredBandwidth(s);
  return { total, stars: exact && total >= 90 ? 3 : total >= 65 ? 2 : 1, efficiency, calculation, independence };
}

function reasonOf(s: FdmScenario, input: FdmInput, signals: SignalResult[], passed: boolean): string {
  const name = (i: number) => s.channels[i]!.callsign;
  if (input.rented === null) return 'Semua instruksi dikirim di frekuensi yang sama, jadi tercampur dan tidak terbaca.';
  if (passed) return 'Semua instruksi terbaca pada saat yang sama.';

  // Sewa kurang: diberi tahu saat pita sudah penuh, bukan begitu disewa.
  const total = s.channels.length;
  const placed = input.positions.filter((p) => p !== null).length;
  const fits = capacity(s, input.rented);
  const disturbed = signals.some((r) => r.status !== 'jernih' && r.status !== 'diam');
  if (fits < total && (placed === total || (placed >= fits && !disturbed)))
    return `Pita ${formatNumber(input.rented)} kHz sudah penuh: hanya cukup untuk ${fits} dari ${total} kanal. Hitung total untuk semuanya, lalu sewa ulang.`;
  const broken = signals.findIndex((r) => r.status === 'rusak');
  if (broken >= 0)
    return `Kanal ${name(broken)} dan ${name(signals[broken]!.interferers[0]!)} bertumpuk, jadi pesannya tercampur.`;
  const cut = signals.findIndex((r) => r.status === 'terpotong');
  if (cut >= 0) return `Sebagian kanal ${name(cut)} ada di luar pita sewa.`;
  const noisy = signals.findIndex((r) => r.status === 'derau');
  if (noisy >= 0)
    return `Celah ${name(noisy)} dan ${name(signals[noisy]!.interferers[0]!)} kurang dari guard band (${s.guard} kHz), jadi sinyalnya bocor.`;
  const left = signals.filter((r) => r.status === 'diam').length;
  return `${left} pesawat belum punya kanal. Seret kanalnya ke dalam pita.`;
}

export function evaluate(s: FdmScenario, input: FdmInput): FdmResult {
  const signals = s.channels.map((_, i) => signalAt(s, input, i));
  const passed = signals.every((r) => r.status === 'jernih');
  const events: FdmEvent[] = [];
  signals.forEach((r, i) => {
    if (r.status === 'diam') return;
    events.push({ t: 0, type: 'kirim', channel: i }, { t: 1, type: 'terima', channel: i });
    // Pesan diterima serentak; yang bergantian hanya runway-nya.
    if (passed) events.push({ t: 1.5 + i * 1.1, type: 'mendarat', channel: i });
  });
  events.sort((a, b) => a.t - b.t);
  return { signals, gaps: gapsOf(s, input), passed, reason: reasonOf(s, input, signals, passed), events, score: passed ? scoreOf(s, input) : null };
}
