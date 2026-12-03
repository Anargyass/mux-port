/** Tujuan belajar: di WDM banyak data lewat satu serat bersamaan, dipisahkan oleh panjang gelombang cahayanya. */
import { startGame } from '../../core/game';
import { formatNumber } from '../../core/number';
import { mountPanel } from './panel';
import { createScenario, evaluate, initialInput, wavelength } from './rules';
import { mountScene } from './scene';

export const startWdm = startGame({
  id: 'wdm', letter: 'B', code: 'WDM', delay: 5000,
  goal: () => 'Semua server berbagi satu serat optik. Beri setiap server cahaya yang berbeda.',
  createScenario, initialInput, evaluate, panel: mountPanel, scene: mountScene,
  counting: (_, __, r) => !r.ready && !r.statuses.some((x) => x === 'mati' || x === 'bentrok'),
  report: (s) => ({
    main: 'Filter tidak meleset', calc: 'Menghitung λ',
    formula: ['λ = c ÷ f', `= 300.000 ÷ ${formatNumber(s.reference)}`, `= ${formatNumber(wavelength(s.reference))} nm`],
    formulaNote: 'Frekuensi lebih tinggi berarti panjang gelombang lebih pendek.',
    text: 'Semua cahaya berjalan bersamaan di satu serat. Setiap filter hanya meloloskan satu panjang gelombang, jadi filter yang meleset membuat data hilang.',
    note: 'Cahaya sungguhan di serat optik adalah inframerah yang tidak terlihat. Warna di sini hanya supaya mudah dibedakan.',
  }),
});
