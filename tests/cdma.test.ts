import { describe, expect, test } from 'vitest';
import {
  assignCode, bitsFor, checkLength, createScenario, dot, evaluate, initialInput, nextBits, processingGain, walsh,
  type CdmaInput, type CdmaScenario,
} from '../src/missions/cdma/rules';

const A = [1, -1, 1, -1];
const B = [1, 1, -1, -1];
const C = [1, -1, -1, 1];
const bad = [1, 1, 1, -1];
const base: CdmaScenario = { seed: 3, dataRate: 10, chipRate: 40, users: ['Andi', 'Bima'], codes: [A, B, C, bad, A] };
const set = (assign: (number | null)[], extra: Partial<CdmaInput> = {}): CdmaInput =>
  ({ ...initialInput(base), length: 4, locks: 1, assign, ...extra });

describe('rumus', () => {
  test('contoh dokumen: 1,28 Mcps / 10 kbps = 128', () =>
    expect(processingGain({ ...base, chipRate: 1280, dataRate: 10 })).toBe(128));
  test('kode Walsh saling ortogonal dan tanpa ++++', () => {
    for (const n of [4, 8]) {
      const codes = walsh(n);
      expect(codes).toHaveLength(n - 1);
      codes.forEach((a, i) => codes.forEach((b, j) => expect(dot(a, b)).toBe(i === j ? n : 0)));
      codes.forEach((c) => expect(c.some((x) => x < 0)).toBe(true));
    }
  });
});

describe('sinyal bertumpuk lalu dipisahkan', () => {
  test('contoh QA: A=1, B=0 → jumlah (0, -2, 2, 0), korelasi +4, -4, dan 0 untuk kode diam', () => {
    let attempt = 0;
    while (bitsFor(base, attempt).join() !== '1,-1') attempt++;
    const r = evaluate(base, set([0, 1], { attempt }));
    expect(r.sum.map((x) => x + 0)).toEqual([0, -2, 2, 0]);
    expect(r.receivers.map((x) => x.correlation)).toEqual([4, -4, 0]);
    expect(r.receivers.map((x) => x.truth)).toEqual(['1', '0', 'diam']);
  });
  test('kode kembar: bentrok', () => expect(evaluate(base, set([0, 4])).statuses).toEqual(['bentrok', 'bentrok']));
  test('kode tidak ortogonal: bocor', () => expect(evaluate(base, set([0, 3])).statuses).toEqual(['bocor', 'bocor']));
  test('panjang kode salah: semua geser dan penerima tidak terbuka', () => {
    const r = evaluate(base, set([0, 1], { length: 8 }));
    expect(r.statuses).toEqual(['geser', 'geser']);
    expect(r.receivers).toHaveLength(0);
    expect(r.reason).not.toContain('4 chip');
  });
});

describe('tebakan dan skor', () => {
  const truth = (i: CdmaInput) => evaluate(base, i).receivers.map((r) => r.truth);
  test('tebakan benar baru lulus setelah dibuka', () => {
    const input = set([0, 1]);
    const guessed = { ...input, guesses: truth(input) };
    expect(evaluate(base, guessed).passed).toBe(false);
    expect(evaluate(base, { ...guessed, opened: true }).score).toMatchObject({ total: 100, stars: 3 });
  });
  test('setelah salah, tebakan dihapus dan skor turun', () => {
    const second = nextBits(set([0, 1], { guesses: ['1', '1', '1'], opened: true }));
    expect(second.guesses).toEqual([null, null, null]);
    const done = { ...second, guesses: truth(second), opened: true };
    expect(evaluate(base, done).score).toMatchObject({ total: 75, stars: 2 });
  });
  test('memasang kartu yang sudah dipakai memindahkannya', () =>
    expect(assignCode(set([0, 1]), 1, 0).assign).toEqual([null, 0]));
  test('mengembalikan kartu ke rak', () => expect(assignCode(set([0, 1]), null, 0).assign).toEqual([null, 1]));
  test('panjang kode harus bilangan bulat', () => {
    for (const v of [null, NaN, 0, 2.5, 5000]) expect(checkLength(v)).toBeTruthy();
    expect(checkLength(8)).toBeNull();
  });
});

test('300 skenario: selalu bisa diselesaikan, dan korelasi selalu sama dengan bit pengirim', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = createScenario(seed);
    const n = processingGain(s);
    expect([4, 8]).toContain(n);
    s.codes.forEach((c) => expect(c.some((x) => x < 0) && c.length === n).toBe(true));
    // Cari kartu yang saling ortogonal seperti yang dilakukan pemain
    const search = (from: number, got: number[]): number[] | null => {
      if (got.length === s.users.length) return got;
      for (let i = from; i < s.codes.length; i++) {
        const found = got.every((j) => dot(s.codes[j]!, s.codes[i]!) === 0) && search(i + 1, [...got, i]);
        if (found) return found;
      }
      return null;
    };
    const chosen = search(0, []) ?? [];
    expect(chosen, `seed ${seed}`).toHaveLength(s.users.length);
    for (let attempt = 0; attempt < 3; attempt++) {
      const input = { ...initialInput(s), length: n, locks: 1, assign: chosen, attempt };
      const r = evaluate(s, input);
      const bits = bitsFor(s, attempt);
      r.receivers.forEach((x) => expect(x.correlation).toBe(x.user === null ? 0 : bits[x.user]! * n));
      expect(evaluate(s, { ...input, guesses: r.receivers.map((x) => x.truth), opened: true }).passed).toBe(true);
    }
  }
});

test('kode cacat dan kode kembar tidak pernah lolos (300 skenario)', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = createScenario(seed);
    s.codes.forEach((a, i) => s.codes.forEach((b, j) => {
      if (i === j || dot(a, b) === 0) return;
      const assign = s.users.map((_, k) => (k === 0 ? i : k === 1 ? j : null));
      const st = evaluate(s, { ...initialInput(s), length: a.length, locks: 1, assign }).statuses;
      expect(st[0]).not.toBe('jernih');
    }));
  }
});

test('mengubah kode setelah hasil dibuka mengganti bit dan memotong skor', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const s = createScenario(seed);
    const open = { ...initialInput(s), length: processingGain(s), locks: 1, opened: true };
    const changed = assignCode(assignCode(open, null, 0), 0, 0);
    expect(changed).toMatchObject({ opened: false, attempt: 1 });
    expect(assignCode({ ...open, opened: false }, 0, 0).attempt).toBe(0);
  }
});
