/** Tujuan belajar: di Sync TDM setiap sumber punya slot tetap, dan slot itu tetap lewat walaupun kosong. */
import { startGame } from '../../core/game';
import { formatNumber } from '../../core/number';
import { mountPanel } from './panel';
import { createScenario, evaluate, initialInput, requiredLink } from './rules';
import { mountScene } from './scene';

export const startSync = startGame({
  id: 'sync', letter: 'C', code: 'Sync TDM', delay: 16000,
  goal: () => 'Satu runway dipakai bergantian. Susun giliran tetap supaya semua pesan utuh.',
  createScenario, initialInput, evaluate, panel: mountPanel, scene: mountScene,
  counting: (s, i, r) => i.link === null || (i.link < requiredLink(s) && !r.statuses.includes('terlantar')),
  report: (s, _, r) => ({
    main: 'Link tidak boros', calc: 'Menghitung link',
    formula: ['jumlah sumber × laju tiap sumber', `= ${s.sources.length} × ${s.rate}`, `= ${requiredLink(s)} kbps`],
    formulaNote: `Slot yang terpakai selama pengiriman tadi ${formatNumber(r.utilisation * 100, 0)}%. Sisanya lewat kosong.`,
    text: 'Pesan dipotong kecil-kecil dan dikirim bergantian. Penerima tahu pemilik tiap potongan dari urutan slotnya, jadi tidak perlu alamat.',
    note: 'Sistem nyata menambah bit penanda awal frame. Pesawat di sini mewakili potongan data, bukan satu pesan utuh.',
  }),
});
