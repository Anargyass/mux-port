/** Skor yang sama untuk semua misi: 50 hasil, 30 hitungan, 20 tanpa petunjuk. */
export interface Score {
  total: number;
  stars: 1 | 2 | 3;
  main: number;
  calculation: number;
  independence: number;
}

/**
 * @param main   0-50, mutu hasil operasi
 * @param locks  berapa kali angka hitungan dikunci (pertama kali gratis, berikutnya -15)
 * @param exact  hitungan tepat dan tanpa kesalahan; syarat 3 bintang
 */
export function makeScore(main: number, locks: number, hints: number, exact: boolean): Score {
  const result = Math.round(Math.min(50, Math.max(0, main)));
  const calculation = Math.max(0, 30 - 15 * Math.max(0, locks - 1));
  const independence = Math.max(0, 20 - 10 * hints);
  const total = result + calculation + independence;
  return { total, stars: exact && total >= 90 ? 3 : total >= 65 ? 2 : 1, main: result, calculation, independence };
}
