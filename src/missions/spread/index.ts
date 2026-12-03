/** Tujuan belajar: di Spread Spectrum sinyal melompat di pita yang lebar, jadi gangguan di satu kanal hanya merusak sedikit. */
import { startGame } from '../../core/game';
import { formatNumber } from '../../core/number';
import { mountPanel } from './panel';
import { createScenario, evaluate, hopRate, initialInput } from './rules';
import { mountScene } from './scene';

export const startSpread = startGame({
  id: 'spread', letter: 'E', code: 'Spread Spectrum', delay: 11000,
  goal: () => 'Ada pengacau di radio. Lompatkan sinyal ke banyak kanal supaya pesan tetap terbaca.',
  createScenario, initialInput, evaluate, panel: mountPanel, scene: mountScene,
  report: (s) => ({
    main: 'Pesan terbaca', calc: 'Menghitung lompatan',
    formula: ['1000 ÷ T', `= 1000 ÷ ${s.dwell}`, `= ${formatNumber(hopRate(s.dwell))} lompatan per detik`],
    formulaNote: 'T adalah lama sinyal menetap di satu kanal, dalam milidetik.',
    text: 'Sinyal memakai pita yang jauh lebih lebar daripada kebutuhannya. Penerima harus tahu polanya dan mulai di waktu yang sama.',
    note: 'Ini bukan enkripsi; sinyalnya hanya lebih sulit diikuti dan diganggu. Spread spectrum sebenarnya teknik penyebaran sinyal. CDMA memakainya supaya banyak pengguna bisa berbagi pita.',
  }),
});
