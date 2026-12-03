/** Hasil terbaik tiap misi. Kalau browser memblokir localStorage, disimpan di memori saja. */
export interface Best { score: number; stars: number }

const KEY = 'mux-port-v2';
let memory: Record<string, Best> = {};

try { memory = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Best>; } catch { /* memori */ }

export const best = (id: string): Best | undefined => memory[id];

/** Mengembalikan true kalau ini rekor baru. */
export function record(id: string, result: Best): boolean {
  const old = memory[id];
  if (old && old.score >= result.score) return false;
  memory[id] = { score: result.score, stars: result.stars };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* memori */ }
  return true;
}
