/** Atur jumlah slot, lihat isi slot dan buffer tiap frame, lalu hitung utilisasinya. */
import type { View } from '../../core/game';
import { cssColor } from '../../scene/props';
import { el } from '../../ui/dom';
import { refill } from '../../ui/drag';
import { numberLock } from '../../ui/lock';
import { checkAnswer, type StatInput, type StatResult, type StatScenario } from './rules';

export function mountPanel(host: HTMLElement, s: StatScenario, set: (c: Partial<StatInput>) => void): View<StatInput, StatResult> {
  let input: StatInput;
  let done = false;

  const lock = numberLock({
    facts: [['Maskapai', String(s.names.length)], ['Buffer', `${s.buffer} paket`]],
    label: 'Berapa persen slot yang terpakai? (boleh dibulatkan)', unit: '%', action: 'Kunci hasil',
    hints: ['Cari jumlah slot terkecil yang tidak membuat paket hilang. Lalu hitung slot berisi di semua frame.', 'slot berisi ÷ semua slot × 100%'],
    check: checkAnswer,
    lock: (answer) => set({ answer, locks: input.locks + 1 }),
    hint: () => set({ hintsUsed: input.hintsUsed + 1 }),
  });
  const reason = el('p', { class: 'reason', role: 'status' });
  const board = el('div', { class: 'stat' });
  host.append(el('div', { class: 'ctl' }, lock.node, el('div', { class: 'spectrum' }, reason, board)));

  const packet = (owner: number | null, cls = '') => owner === null
    ? el('i', { class: `pkt none ${cls}` })
    : el('i', { class: `pkt ${cls}`, style: `--c:${cssColor(owner)}` }, s.names[owner]![0]);
  const row = (name: string, nodes: HTMLElement[]) => el('div', { class: 'stat-row' }, el('b', {}, name), ...nodes);

  return {
    render(r, i) {
      input = i;
      reason.textContent = r.reason;
      reason.dataset.tone = r.tone;
      lock.update(i.answer, i.hintsUsed);
      const change = (by: number) => el('button', {
        type: 'button', 'data-key': `by${by}`, 'aria-label': by < 0 ? 'Kurangi slot' : 'Tambah slot',
        disabled: done || i.slots + by < 1 || i.slots + by > s.names.length, onclick: () => set({ slots: i.slots + by }),
      }, by < 0 ? '−' : '+');
      refill(board,
        el('div', { class: 'tray-row' },
          el('b', {}, 'Slot per frame'), el('span', { class: 'stepper' }, change(-1), el('output', {}, String(i.slots)), change(1)),
          el('span', { class: 'push' }),
          el('button', { class: 'toggle', type: 'button', 'data-key': 'rush', disabled: done, 'aria-pressed': String(i.rush), onclick: () => set({ rush: !i.rush }) },
            i.rush ? 'Kembali ke jam biasa' : 'Uji: semua ramai terus')),
        row('Frame', r.frames.map((_, f) => el('span', { class: 'no' }, String(f + 1)))),
        row('Datang', r.frames.map((f) => el('span', {}, ...f.arrivals.map((o) => packet(o))))),
        row('Slot', r.frames.map((f) => el('span', { class: 'link-cells' }, ...f.sent.map((o) => packet(o, 'addr'))))),
        row('Buffer', r.frames.map((f) => el('span', {},
          ...Array.from({ length: s.buffer }, (_, k) => packet(f.waiting[k] ?? null, 'small')),
          f.lost.length ? el('em', {}, `−${f.lost.length}`) : null))));
    },
    finish() { done = true; lock.disable(); },
    dispose() {},
  };
}
