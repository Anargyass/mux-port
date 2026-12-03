/**
 * Membaca angka gaya Indonesia: titik = ribuan, koma = desimal.
 * Titik yang tidak diikuti tepat tiga angka dianggap desimal ("12.5" = 12,5).
 * Mengembalikan null kalau bukan angka.
 */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(/\s+/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return null;
}

export const formatNumber = (n: number, digits = 1): string =>
  n.toLocaleString('id-ID', { maximumFractionDigits: digits });
