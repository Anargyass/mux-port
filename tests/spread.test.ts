import { describe, expect, test } from 'vitest';
import { parseNumber } from '../src/core/number';
import {
  checkRate, createScenario, evaluate, hopRate, HOPS, initialInput, type SpreadInput, type SpreadScenario,
} from '../src/missions/spread/rules';

const base: SpreadScenario = {
  seed: 1, dwell: 4, message: 'TURUN350', late: 2,
  patterns: [
    { name: 'A', channels: [3, 7, 1, 5, 0, 6, 2, 4] },
    { name: 'B', channels: [0, 2, 4, 6, 1, 3, 5, 7] },
    { name: 'C', channels: Array(8).fill(3) },
    { name: 'D', channels: [3, 4, 3, 4, 3, 4, 3, 4] },
  ],
};
const run = (extra: Partial<SpreadInput>) => evaluate(base, { ...initialInput(), rate: 250, locks: 1, ...extra });
const good = (r: ReturnType<typeof run>) => r.hops.filter((h) => h.status === 'jernih').length;

test('1000 / T: 10 ms → 100, 4 ms → 250 lompatan per detik', () => expect([10, 4].map(hopRate)).toEqual([100, 250]));

describe('akibat', () => {
  test('diam di satu kanal: semuanya tertutup pengacau', () => expect(good(run({ sender: 2, receiver: 2, shift: 2 }))).toBe(0));
  test('pita sempit: separuh rusak', () => expect(good(run({ sender: 3, receiver: 3, shift: 2 }))).toBe(4));
  test('pita lebar, sepola, sewaktu: hanya satu lompatan yang rusak', () => {
    const r = run({ sender: 0, receiver: 0, shift: 2 });
    expect(good(r)).toBe(7);
    expect(r.width).toBe(8);
    expect(r.score).toMatchObject({ total: 100, stars: 3 });
  });
  test('sepola tetapi terlambat: hanya potongan', () => {
    const r = run({ sender: 0, receiver: 0, shift: 0 });
    expect(good(r)).toBeLessThan(4);
    expect(r.reason).toContain('sewaktu');
  });
  test('pola berbeda: gagal di semua geseran', () => {
    for (let shift = 0; shift < HOPS; shift++) expect(run({ sender: 0, receiver: 1, shift }).passed).toBe(false);
  });
  test('hitungan salah: belum lulus dan jawabannya tidak dibocorkan', () => {
    const r = run({ sender: 0, receiver: 0, shift: 2, rate: 40 });
    expect(r.passed).toBe(false);
    expect(r.reason).not.toContain('250');
  });
});

test('hitungan salah disebut bersama masalah pola', () => {
  const r = run({ sender: 2, receiver: 0, rate: 124 });
  expect(r.reason).toContain('diam di satu kanal');
  expect(r.reason).toContain('belum tepat');
  expect(run({ sender: 2 }).reason).not.toContain('belum tepat');
});

test('input lompatan', () => {
  for (const v of [null, NaN, 0, -1]) expect(checkRate(v)).toBeTruthy();
  expect(checkRate(250)).toBeNull();
  // "1.000" dibaca seribu: boleh dikunci dan dinilai salah. Angka mustahil ditolak tanpa penalti.
  expect(checkRate(parseNumber('1.000'))).toBeNull();
  expect(checkRate(parseNumber('99999999999'))).toContain('Terlalu cepat');
});

test('300 skenario: hanya pola lebar, sama, dan sewaktu yang menang', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = createScenario(seed);
    let wins = 0;
    for (let sender = 0; sender < 4; sender++) for (let receiver = 0; receiver < 4; receiver++) for (let shift = 0; shift < HOPS; shift++) {
      const r = evaluate(s, { ...initialInput(), rate: hopRate(s.dwell), locks: 1, sender, receiver, shift });
      if (!r.passed) continue;
      wins++;
      expect(r.width).toBe(8);
      expect(shift).toBe(s.late);
    }
    expect(wins, `seed ${seed}`).toBe(2);
  }
});
