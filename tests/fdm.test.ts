import { describe, expect, test } from 'vitest';
import {
  checkRent, createScenario, evaluate, initialInput, maxPosition, rent, requiredBandwidth, snapPosition,
  type FdmInput, type FdmScenario,
} from '../src/missions/fdm/rules';

const base: FdmScenario = {
  seed: 1, width: 25, guard: 5,
  channels: [
    { callsign: 'MX-1', message: 'TURUN KE 2000 KAKI' },
    { callsign: 'MX-2', message: 'BELOK KIRI KE 270' },
    { callsign: 'MX-3', message: 'IZIN MENDARAT DI 09' },
  ],
};
const at = (positions: (number | null)[], rented = 200, extra: Partial<FdmInput> = {}): FdmInput =>
  ({ ...initialInput(base), rented, rentCount: 1, positions, ...extra });
const statuses = (i: FdmInput) => evaluate(base, i).signals.map((s) => s.status);

describe('rumus', () => {
  test('contoh dokumen: 4 kanal 25 kHz, total guard band 20 kHz', () => {
    // Dokumen memakai total guard 20 kHz; dengan guard di antara kanal saja itu 3 celah.
    const s = { ...base, channels: [...base.channels, base.channels[0]!], guard: 20 / 3 };
    expect(requiredBandwidth(s)).toBeCloseTo(120);
  });
  test('N x B + (N - 1) x guard', () => expect(requiredBandwidth(base)).toBe(85));
});

describe('gangguan', () => {
  test('sebelum menyewa, semua pesan rusak', () => expect(statuses(initialInput(base))).toEqual(['rusak', 'rusak', 'rusak']));
  test('bertumpuk: hanya pasangan yang kena', () => expect(statuses(at([0, 20, 100]))).toEqual(['rusak', 'rusak', 'jernih']));
  test('menempel (celah 0): berderau', () => expect(statuses(at([0, 25, 100]))).toEqual(['derau', 'derau', 'jernih']));
  test('bertumpuk dan bocor sekaligus: rusak', () => expect(statuses(at([25, 5, 50]))[0]).toBe('rusak'));
  test('tepat guard minimum: jernih', () => expect(statuses(at([0, 30, 60]))).toEqual(['jernih', 'jernih', 'jernih']));
  test('lebih lebar dari guard: tetap jernih', () => expect(statuses(at([0, 50, 120]))).toEqual(['jernih', 'jernih', 'jernih']));
  test('kanal yang belum dipasang diam dan tidak mengganggu', () => expect(statuses(at([0, null, 30]))).toEqual(['jernih', 'diam', 'jernih']));
  test('ruang antar kanal untuk panel', () =>
    expect(evaluate(base, at([60, 0, 20])).gaps).toEqual([{ from: 20, to: 25, kind: 'tumpuk' }, { from: 45, to: 60, kind: 'cukup' }]));
  test('urutan kanal bebas', () => expect(evaluate(base, at([60, 0, 30], 85)).passed).toBe(true));
  test('di luar pita sewa: terpotong', () => expect(statuses(at([0, 30, 60], 80))[2]).toBe('terpotong'));
  test('pesan jernih utuh, yang lain berubah', () => {
    const r = evaluate(base, at([0, 20, 100]));
    expect(r.signals[2]!.received).toBe(base.channels[2]!.message);
    expect(r.signals[0]!.received).not.toBe(base.channels[0]!.message);
  });
  test('semua pesan dikirim dan diterima serentak', () => {
    const e = evaluate(base, at([0, 30, 60])).events;
    expect(new Set(e.filter((x) => x.type === 'kirim').map((x) => x.t)).size).toBe(1);
    expect(new Set(e.filter((x) => x.type === 'terima').map((x) => x.t)).size).toBe(1);
  });
});

describe('sewa dan skor', () => {
  test('sewa tepat, sekali, tanpa petunjuk: 100 poin', () =>
    expect(evaluate(base, at([0, 30, 60], 85)).score).toMatchObject({ total: 100, stars: 3 }));
  test('sewa berlebih lulus dengan skor berkurang', () => {
    const s = evaluate(base, at([0, 30, 60], 170)).score!;
    expect(s.total).toBe(75);
  });
  test('coba-coba menyewa ulang tidak mendapat 3 bintang', () =>
    expect(evaluate(base, at([0, 30, 60], 85, { rentCount: 2 })).score!.stars).toBe(2));
  test('sewa sedikit berlebih tidak mendapat 3 bintang', () => {
    for (const rented of [90, 105]) expect(evaluate(base, at([0, 30, 60], rented)).score!.stars).toBe(2);
  });
  test('satu petunjuk masih 3 bintang, dua petunjuk tidak, dan poinnya tidak negatif', () => {
    const s = (hintsUsed: number) => evaluate(base, at([0, 30, 60], 85, { hintsUsed })).score!;
    expect([s(1).stars, s(2).stars, s(3).independence]).toEqual([3, 2, 0]);
  });
  test('sewa sangat boros dan sering mengulang: 1 bintang', () =>
    expect(evaluate(base, at([0, 30, 60], 600, { rentCount: 5 })).score).toMatchObject({ stars: 1, calculation: 0 }));
  test('belum lulus: tanpa skor', () => expect(evaluate(base, at([0, 20, 100])).score).toBeNull());
  test('sewa kurang diberi tahu setelah semua kanal dipasang', () =>
    expect(evaluate(base, at([0, 25, 55], 80)).reason).toContain('2 dari 3 kanal'));
  test('sewa kurang diberi tahu begitu pita penuh, walau masih ada pesawat tanpa kanal', () => {
    expect(evaluate(base, at([0, null, null], 30)).reason).toContain('1 dari 3 kanal');
    expect(evaluate(base, at([null, null, null], 30)).reason).toContain('belum punya kanal');
    expect(evaluate(base, at([0, null, null], 85)).reason).toContain('belum punya kanal');
  });
  test('sewa ulang yang lebih sempit melepas kanal yang tidak muat', () =>
    expect(rent(base, at([0, 30, 60], 85), 60)).toMatchObject({ rented: 60, rentCount: 2, positions: [0, 30, null] }));
  test('masukan ditolak dengan alasan', () => {
    expect(checkRent(base, null)).toBeTruthy();
    expect(checkRent(base, NaN)).toBeTruthy();
    expect(checkRent(base, 0)).toBeTruthy();
    expect(checkRent(base, 10)).toContain('25 kHz');
    expect(checkRent(base, 601)).toBeTruthy();
    expect(checkRent(base, 85)).toBeNull();
  });
  test('posisi dibulatkan dan tidak keluar pita', () => {
    expect(snapPosition(base, 85, 31.9)).toBe(30);
    expect(snapPosition(base, 85, 999)).toBe(60);
    expect(snapPosition(base, 85, -9)).toBe(0);
    expect(maxPosition(base, 83)).toBe(55);
  });
});

test('500 skenario acak: susunan rapat pas di pita hasil rumus, dan 5 kHz lebih sempit tidak muat', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const s = createScenario(seed);
    expect(createScenario(seed)).toEqual(s);
    expect(new Set(s.channels.map((c) => c.callsign)).size).toBe(s.channels.length);
    const need = requiredBandwidth(s);
    const tight = s.channels.map((_, i) => i * (s.width + s.guard));
    const input = { ...initialInput(s), rentCount: 1, positions: tight };
    expect(evaluate(s, { ...input, rented: need }).score!.total).toBe(100);
    expect(evaluate(s, { ...input, rented: need - 5 }).passed).toBe(false);
  }
});

test('gangguan apa pun selalu mengubah pesan yang diterima (500 skenario)', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const s = createScenario(seed);
    const unrented = evaluate(s, initialInput(s));
    const touching = evaluate(s, { ...initialInput(s), rented: 600, rentCount: 1, positions: s.channels.map((_, i) => i * s.width) });
    const slight = evaluate(s, { ...initialInput(s), rented: 600, rentCount: 1, positions: s.channels.map((_, i) => i * (s.width - 5)) });
    for (const r of [unrented, touching, slight])
      r.signals.forEach((x, i) => expect(x.received, `seed ${seed} kanal ${i} ${x.status}`).not.toBe(s.channels[i]!.message));
  }
});

test('semua pesan muat di kotak pesawat (20 huruf)', () => {
  for (let seed = 1; seed <= 200; seed++)
    for (const c of createScenario(seed).channels) expect(c.message.length, c.message).toBeLessThanOrEqual(20);
});
