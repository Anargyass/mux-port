import { describe, expect, test } from 'vitest';
import {
  checkLambda, createScenario, evaluate, initialInput, placeFilter, placeLaser, wavelength, type WdmInput, type WdmScenario,
} from '../src/missions/wdm/rules';

const base: WdmScenario = {
  seed: 1, reference: 192,
  servers: [{ name: 'Peta', message: 'PETA RUTE' }, { name: 'Cuaca', message: 'HUJAN 5KM' }, { name: 'Kamera', message: 'GERBANG 4' }],
  lasers: [187.5, 192, 200, 187.5], filters: [1600, 1563, 1500, 1550],
};
const run = (extra: Partial<WdmInput>) => evaluate(base, { ...initialInput(base), lambda: 1562.5, locks: 1, ...extra });

test('λ = c / f: 187,5 → 1600; 192 → 1562,5; 200 → 1500 nm', () =>
  expect([187.5, 192, 200].map(wavelength)).toEqual([1600, 1562.5, 1500]));

describe('akibat', () => {
  test('laser dan filter cocok: semua data tiba bersamaan', () => {
    const r = run({ lasers: [0, 1, 2], filters: [0, 1, 2] });
    expect(r.received).toEqual(['PETA RUTE', 'HUJAN 5KM', 'GERBANG 4']);
    expect(r.score).toMatchObject({ total: 100, stars: 3 });
  });
  test('dua laser di λ sama: bentrok dan datanya bercampur', () => {
    const r = run({ lasers: [0, 3, 2], filters: [0, 1, 2] });
    expect(r.statuses).toEqual(['bentrok', 'bentrok', 'jernih']);
    expect(r.received[0]).not.toBe('PETA RUTE');
  });
  test('filter meleset: data hilang, tidak menunggu', () => {
    const r = run({ lasers: [0, 1, 2], filters: [0, 3, 2] });
    expect(r.statuses[1]).toBe('hilang');
    expect(r.received[1]).toBe('');
    expect(r.reason).toContain('hilang');
  });
  test('filter milik tetangga: data yang tiba milik server lain', () => {
    const r = run({ lasers: [0, 1, 2], filters: [1, 0, 2] });
    expect(r.statuses).toEqual(['tertukar', 'tertukar', 'jernih']);
    expect(r.received[0]).toBe('HUJAN 5KM');
  });
  test('hitungan λ salah: belum lulus walaupun filternya kebetulan cocok', () =>
    expect(run({ lambda: 1600, lasers: [0, 1, 2], filters: [0, 1, 2] }).passed).toBe(false));
});

test('filter yang meleset mengurangi skor', () => {
  let i = { ...initialInput(base), lambda: 1562, locks: 1, lasers: [0, 1, 2] };
  i = placeFilter(base, i, 0, 3) as typeof i;
  i = placeFilter(base, i, 0, 0) as typeof i;
  expect(i.misses).toBe(1);
  expect(placeFilter(base, i, null, 0).filters[0]).toBe(null);
  expect(placeLaser(base, i, 1, 0).lasers).toEqual([null, 0, 2]);
});

test('filter dulu lalu coba-coba laser tetap dihitung meleset', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const s = createScenario(seed);
    const fits = (l: number) => Math.abs(wavelength(s.lasers[l]!) - s.filters[0]!) <= 1;
    let i = placeFilter(s, initialInput(s), 0, 0);
    expect(i.misses).toBe(0);
    s.lasers.forEach((_, l) => { i = placeLaser(s, i, 0, l); });
    expect(i.misses, `seed ${seed}`).toBe(s.lasers.filter((_, l) => !fits(l)).length);
    expect(placeLaser(s, i, null, s.lasers.length - 1).misses).toBe(i.misses);
  }
});

test('λ salah disebut segera setelah dikunci, sebelum laser dipasang', () => {
  expect(run({ lambda: 1500 }).reason).toContain('λ belum tepat');
  expect(run({}).reason).not.toContain('λ belum tepat');
});

test('input λ', () => {
  for (const v of [null, NaN, 0, -5, 1.6, 1e6]) expect(checkLambda(v)).toBeTruthy();
  expect(checkLambda(1562.5)).toBeNull();
});

test('300 skenario: selalu ada susunan yang menang, dan tiap filter hanya cocok dengan satu frekuensi', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const s = createScenario(seed);
    const n = s.servers.length;
    const kinds = [...new Set(s.lasers)];
    expect(kinds).toHaveLength(n);
    const lasers = kinds.map((f) => s.lasers.indexOf(f));
    const filters = kinds.map((f) => s.filters.findIndex((nm) => Math.abs(nm - wavelength(f)) <= 1));
    expect(new Set(filters).size).toBe(n);
    const r = evaluate(s, { ...initialInput(s), lambda: Math.round(wavelength(s.reference)), locks: 1, lasers, filters });
    expect(r.passed, `seed ${seed}`).toBe(true);
  }
});
