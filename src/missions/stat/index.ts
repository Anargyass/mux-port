/** Tujuan belajar: di Stat TDM slot dipakai siapa pun yang punya data, jadi hemat, tetapi butuh alamat dan buffer. */
import { startGame } from '../../core/game';
import { formatNumber } from '../../core/number';
import { mountPanel } from './panel';
import { bestSlots, createScenario, evaluate, initialInput, utilisation } from './rules';
import { mountScene } from './scene';

export const startStat = startGame({
  id: 'stat', letter: 'D', code: 'Stat TDM', delay: 12000,
  goal: () => 'Slot dipakai siapa pun yang punya data. Sewa slot sesedikit mungkin tanpa paket hilang.',
  createScenario, initialInput, evaluate, panel: mountPanel, scene: mountScene,
  counting: (s, i) => !i.rush && i.slots === bestSlots(s),
  report: (s, input, r) => ({
    main: 'Slot paling hemat', calc: 'Menghitung utilisasi',
    formula: ['slot terpakai ÷ semua slot × 100%', `= ${r.used} ÷ ${r.total} × 100%`, `= ${formatNumber(utilisation(r.used, r.total))}%`],
    formulaNote: `Cukup ${input.slots} slot per frame untuk ${s.names.length} sumber. Sync TDM butuh ${s.names.length} slot.`,
    text: 'Slot tidak dipesan, jadi jarang kosong. Karena urutannya tidak tetap, setiap slot harus membawa alamat.',
    note: 'Alamat memakan sebagian isi slot, jadi slot yang terisi penuh pun bukan 100% data. Kalau semua sumber ramai terus, buffer penuh dan paket hilang.',
  }),
});
