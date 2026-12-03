/** Satu kalimat pembeda di laporan skor, untuk teknik yang paling sering tertukar. */
const FDM_WDM = 'prinsipnya sama, dipisah menurut frekuensi. FDM dipakai untuk sinyal listrik atau radio, WDM untuk cahaya di serat optik.';
const SYNC_STAT = 'Sync TDM memesan slot untuk setiap sumber. Stat TDM memberi slot hanya kepada yang punya data, jadi perlu alamat dan buffer.';
const SPREAD_CDMA = 'Spread Spectrum adalah teknik penyebaran sinyal. CDMA memakainya supaya banyak pengguna bisa berbagi pita, dibedakan oleh kode.';

export const COMPARE: Record<string, { other: string; text: string }> = {
  fdm: { other: 'WDM', text: FDM_WDM },
  wdm: { other: 'FDM', text: FDM_WDM },
  sync: { other: 'Stat TDM', text: SYNC_STAT },
  stat: { other: 'Sync TDM', text: SYNC_STAT },
  spread: { other: 'CDMA', text: SPREAD_CDMA },
  cdma: { other: 'Spread Spectrum', text: SPREAD_CDMA },
};
