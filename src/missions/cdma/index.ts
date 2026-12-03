/** Tujuan belajar: di CDMA semua sinyal bertumpuk di waktu dan frekuensi yang sama, lalu dipisahkan dengan kode ortogonal. */
import { startGame } from '../../core/game';
import { mountPanel } from './panel';
import { createScenario, evaluate, initialInput, processingGain } from './rules';
import { mountScene } from './scene';

export const startCdma = startGame({
  id: 'cdma', letter: 'F', code: 'CDMA', delay: 4200,
  goal: () => 'Semua petugas berbicara bersamaan. Pisahkan pesan mereka dengan kode.',
  createScenario, initialInput, evaluate, panel: mountPanel, scene: mountScene,
  counting: (s, i) => i.length !== processingGain(s),
  report: (s) => ({
    main: 'Menebak bit', calc: 'Menghitung kode',
    formula: ['chip rate ÷ data rate', `= ${s.chipRate} ÷ ${s.dataRate}`, `= ${processingGain(s)} chip per bit`],
    formulaNote: `Jaringan sungguhan memakai kode lebih panjang, misalnya 1,28 Mcps ÷ 10 kbps = 128 chip per bit.`,
    text: 'Semua sinyal dijumlahkan di waktu dan frekuensi yang sama. Penerima mengalikannya dengan kode satu pengirim. Sinyal pengirim lain saling meniadakan menjadi nol.',
    note: 'Hasil nol itu hanya terjadi kalau kodenya ortogonal dan pengirimnya sinkron. Di dunia nyata masih ada sisa gangguan, jadi kekuatan sinyal tiap pengguna harus diatur.',
  }),
});
