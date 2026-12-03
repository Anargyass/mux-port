import { expect, test } from 'vitest';
import { COMPARE } from '../src/core/compare';
import { CALLS, createCalls, grade, ROUNDS, TRAITS } from '../src/missions/emergency/rules';

test('setiap teknik punya dua situasi, satu ciri, dan satu kalimat pembeda', () => {
  for (const id of Object.keys(TRAITS)) {
    expect(CALLS.filter((c) => c.answer === id)).toHaveLength(2);
    expect(COMPARE[id]).toBeTruthy();
  }
});

test('situasi tidak menyebut nama teknik jawabannya', () => {
  for (const c of CALLS) expect(c.text).not.toMatch(/FDM|WDM|TDM|CDMA|spread|kode|panjang gelombang/i);
});

test('200 putaran: enam panggilan berbeda, dan seed sama memberi soal sama', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const calls = createCalls(seed);
    expect(new Set(calls.map((c) => c.text)).size).toBe(ROUNDS);
    expect(createCalls(seed)).toEqual(calls);
  }
});

test('nilai dan teknik yang perlu diulang', () => {
  const calls = createCalls(7);
  const right = calls.map((c) => c.answer);
  expect(grade(calls, right)).toEqual({ correct: 6, stars: 3, repeat: [] });
  const one = [right[0] === 'fdm' ? 'wdm' : 'fdm', ...right.slice(1)];
  expect(grade(calls, one)).toEqual({ correct: 5, stars: 2, repeat: [right[0]] });
  expect(grade(calls, []).stars).toBe(0);
});
