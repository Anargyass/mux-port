import { expect, test } from 'vitest';
import { parseNumber } from '../src/core/number';

test.each([
  ['120', 120], ['1.000', 1000], ['1.000,5', 1000.5], ['12,5', 12.5], ['12.5', 12.5], [' 1 000 ', 1000], ['0', 0],
])('%s dibaca %d', (text, value) => expect(parseNumber(text)).toBe(value));

test.each(['', 'abc', '12kHz', '-5', '1,2,3', '1e3'])('"%s" ditolak', (text) => expect(parseNumber(text)).toBeNull());
