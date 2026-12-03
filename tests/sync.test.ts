import { describe, expect, test } from 'vitest';
import {
  checkLink, createScenario, evaluate, initialInput, placeSlot, removeSlot, requiredLink, type SyncInput, type SyncScenario,
} from '../src/missions/sync/rules';

const base: SyncScenario = {
  seed: 1, rate: 64,
  sources: [
    { name: 'Elang', message: 'BAGASI', start: 0 },
    { name: 'Camar', message: 'PINTU7', start: 3 },
    { name: 'Nuri', message: 'TUNGGU', start: 0 },
  ],
};
const run = (link: number | null, frame: number[], extra: Partial<SyncInput> = {}) =>
  evaluate(base, { ...initialInput(), link, locks: 1, frame, ...extra });

test('laju link = N x R', () => {
  expect(requiredLink(base)).toBe(192);
  expect(requiredLink({ ...base, rate: 64, sources: Array(24).fill(base.sources[0]) })).toBe(1536);
});

describe('akibat', () => {
  test('satu slot per sumber: semua pesan dirangkai utuh', () => {
    const r = run(192, [0, 1, 2]);
    expect(r.received).toEqual(['BAGASI', 'PINTU7', 'TUNGGU']);
    expect(r.score).toMatchObject({ total: 100, stars: 3 });
  });
  test('slot sumber yang sepi tetap lewat kosong dan tidak dipakai yang lain', () => {
    const r = run(192, [0, 1, 2]);
    const early = r.slots.filter((x) => x.owner === 1 && x.t < 3);
    expect(early).toHaveLength(3);
    expect(early.every((x) => x.letter === null)).toBe(true);
    expect(r.utilisation).toBeLessThan(1);
  });
  test('pesan dipotong: huruf berurutan datang dari sumber yang berbeda', () =>
    expect(run(192, [0, 2, 1]).slots.slice(0, 2).map((x) => x.letter)).toEqual(['B', 'T']));
  test('sumber sepi tidak diberi slot: pesannya tidak pernah berangkat', () => {
    const r = run(192, [0, 2]);
    expect(r.statuses).toEqual(['lancar', 'terlantar', 'lancar']);
    expect(r.received[1]).toBe('');
    expect(r.reason).toContain('Camar');
  });
  test('link lebih lambat dari N x R: antre, dan jawabannya tidak dibocorkan', () => {
    const r = run(128, [0, 1, 2]);
    expect(r.statuses).toEqual(['antre', 'antre', 'antre']);
    expect(r.received[0]!.length).toBeLessThanOrEqual(6);
    expect(r.reason).not.toContain('192');
  });
  test('slot ganda mengurangi jatah yang lain', () =>
    expect(run(192, [0, 0, 1, 2]).statuses).toEqual(['lancar', 'antre', 'antre']));
  test('link berlebih tetap jalan, tetapi boros', () =>
    expect(run(384, [0, 1, 2]).score).toMatchObject({ main: 25, stars: 2 }));
});

test('menyusun slot', () => {
  let i = placeSlot(initialInput(), 2, 5);
  i = placeSlot(i, 0, 1);
  expect(i.frame).toEqual([2, 0]);
  expect(placeSlot(i, 1, 0).frame).toEqual([1, 0]);
  expect(removeSlot(i, 0).frame).toEqual([0]);
});

test('input laju link', () => {
  for (const v of [null, NaN, 0, -3, 10, 9999]) expect(checkLink(base, v)).toBeTruthy();
  expect(checkLink(base, 192)).toBeNull();
});

test('300 skenario: jawaban tepat selalu menang, dan kurang 1 kbps selalu gagal', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = createScenario(seed);
    const input = { ...initialInput(), link: requiredLink(s), locks: 1, frame: s.sources.map((_, i) => i) };
    const r = evaluate(s, input);
    expect(r.passed, `seed ${seed}`).toBe(true);
    expect(r.received).toEqual(s.sources.map((x) => x.message));
    expect(r.score!.stars).toBe(3);
    expect(evaluate(s, { ...input, link: requiredLink(s) - 1 }).passed).toBe(false);
  }
});
