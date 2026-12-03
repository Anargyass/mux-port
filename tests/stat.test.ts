import { describe, expect, test } from 'vitest';
import {
  bestSlots, checkAnswer, createScenario, evaluate, initialInput, simulate, utilisation, type StatInput, type StatScenario,
} from '../src/missions/stat/rules';

const base: StatScenario = {
  seed: 1, names: ['Elang', 'Camar', 'Nuri', 'Pipit'], buffer: 2,
  traffic: [[0], [0, 1, 2, 3], [], [1, 2], [0], [3], [1, 2], [0]],
};
const run = (extra: Partial<StatInput>) => evaluate(base, { ...initialInput(base), locks: 1, ...extra });

test('contoh dokumen: 80 dari 100 slot = 80%', () => expect(utilisation(80, 100)).toBe(80));

describe('buffer dan alamat', () => {
  test('tiap slot membawa alamat sumbernya, dan yang belum dapat slot menunggu', () => {
    const f = simulate(base.traffic, 2, 2)[1]!;
    expect(f.sent).toEqual([0, 1]);
    expect(f.waiting).toEqual([2, 3]);
    expect(f.lost).toEqual([]);
  });
  test('buffer penuh: paket baru hilang', () => {
    const r = run({ slots: 1 });
    expect(r.lost).toBe(2);
    expect(r.reason).toContain('hilang');
  });
  test('2 slot cukup untuk 4 sumber, padahal semua pernah ramai bersamaan', () => {
    expect(bestSlots(base)).toBe(2);
    const r = run({ slots: 2, answer: 75 });
    expect([r.used, r.total]).toEqual([12, 16]);
    expect(r.score).toMatchObject({ total: 100, stars: 3 });
  });
  test('slot sebanyak sumber: terkirim tetapi boros, belum lulus', () => {
    const r = run({ slots: 4, answer: 37.5 });
    expect(r.passed).toBe(false);
    expect(r.reason).toContain('kosong');
  });
  test('semua ramai terus: buffer meluap dan tidak bisa lulus', () => {
    const r = run({ slots: 2, rush: true, answer: 100 });
    expect(r.lost).toBe(8 * 2 - 2);
    expect(r.passed).toBe(false);
  });
});

test('jawaban boleh dibulatkan, tetapi tidak asal', () => {
  const s = { ...base, traffic: [...base.traffic.slice(0, 7), []] }; // 11 / 16 = 68,75%
  const at = (answer: number) => evaluate(s, { ...initialInput(s), slots: 2, locks: 1, answer }).passed;
  expect(at(69)).toBe(true);
  expect(at(68.75)).toBe(true);
  expect(at(70)).toBe(false);
  for (const v of [null, NaN, -1, 101]) expect(checkAnswer(v)).toBeTruthy();
});

test('300 skenario: 2-3 slot cukup, dan paket tidak muncul atau lenyap sendiri', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = createScenario(seed);
    const k = bestSlots(s);
    expect([2, 3]).toContain(k);
    expect(s.traffic.some((f) => f.length === 4)).toBe(true);
    for (let slots = 1; slots <= 4; slots++) {
      const r = evaluate(s, { ...initialInput(s), slots });
      const left = r.frames[r.frames.length - 1]!.waiting.length;
      expect(r.used + r.lost + left).toBe(s.traffic.flat().length);
    }
    const r = evaluate(s, { ...initialInput(s), slots: k });
    expect(evaluate(s, { ...initialInput(s), slots: k, locks: 1, answer: Math.round(utilisation(r.used, r.total)) }).passed).toBe(true);
  }
});
