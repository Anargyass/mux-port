/** Pasang kartu kode ke petugas, lalu tebak bit dari sinyal yang sudah dijumlahkan. */
import type { View } from '../../core/game';
import { el } from '../../ui/dom';
import { dragDrop, refill } from '../../ui/drag';
import { numberLock } from '../../ui/lock';
import { css, cssColor } from '../../scene/props';
import {
  assignCode, checkLength, nextBits, processingGain, type CdmaInput, type CdmaResult, type CdmaScenario, type Code, type Guess,
} from './rules';

const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const codeText = (c: Code) => c.map((x) => (x > 0 ? '+' : '−')).join('');
const cells = (values: readonly (number | string)[], cls = '') =>
  el('span', { class: `cells ${cls}` }, ...values.map((v) => el('i', {}, typeof v === 'number' ? sign(v) : v)));

export function mountPanel(host: HTMLElement, s: CdmaScenario, set: (c: Partial<CdmaInput>) => void): View<CdmaInput, CdmaResult> {
  const chips = processingGain(s);
  let input: CdmaInput;
  let done = false;

  const lock = numberLock({
    facts: [['Petugas', String(s.users.length)], ['Data rate', `${s.dataRate} kbps`], ['Chip rate', `${s.chipRate} kcps`]],
    label: 'Berapa chip untuk setiap satu bit?', unit: 'chip', action: 'Kunci kode',
    hints: ['Bagi chip rate dengan data rate. Hasilnya disebut processing gain.', `${s.chipRate} ÷ ${s.dataRate} = … chip`],
    check: checkLength,
    lock: (length) => set({ length, locks: input.locks + 1 }),
    hint: () => set({ hintsUsed: input.hintsUsed + 1 }),
  });
  const reason = el('p', { class: 'reason', role: 'status' });
  const board = el('div', { class: 'cdma' });
  host.append(el('div', { class: 'ctl' }, lock.node, el('div', { class: 'spectrum' }, reason, board)));

  const off = dragDrop(board, (card, target) => {
    if (done || input.length !== chips) return;
    set(assignCode(input, target === null || target === 'rak' ? null : Number(target), Number(card)));
  });

  const card = (i: number) => {
    const user = input.assign.indexOf(i);
    return el('button', {
      class: 'card', type: 'button', 'data-drag': i, 'data-key': `card${i}`, disabled: done,
      style: user >= 0 ? `--c:${cssColor(user)}` : undefined, 'aria-label': `Kartu kode ${codeText(s.codes[i]!)}`,
    }, codeText(s.codes[i]!));
  };

  function guessButtons(row: number, r: CdmaResult): HTMLElement {
    if (input.opened) {
      const ok = r.correct[row];
      const truth = r.receivers[row]!.truth;
      return el('span', { class: 'answer', 'data-tone': ok ? 'good' : 'bad' },
        `= ${sign(r.receivers[row]!.correlation)}, ${truth === 'diam' ? 'diam' : `bit ${truth}`} ${ok ? '✓' : '✗'}`);
    }
    const choose = (g: Guess) => set({ guesses: input.guesses.map((x, i) => (i === row ? g : x)) });
    return el('span', { class: 'choices' }, ...(['1', '0', 'diam'] as Guess[]).map((g) =>
      el('button', {
        type: 'button', 'data-key': `g${row}${g}`, 'aria-pressed': String(input.guesses[row] === g), onclick: () => choose(g),
      }, g === 'diam' ? 'diam' : `bit ${g}`)));
  }

  return {
    render(r, i) {
      input = i;
      reason.textContent = r.reason;
      reason.dataset.tone = r.tone;
      lock.update(i.length, i.hintsUsed);
      if (i.length !== chips) {
        refill(board, el('p', { class: 'empty' }, 'Kartu kode terbuka setelah jumlah chip per bit tepat.'));
        return;
      }
      const reading = r.receivers.length > 0;
      const rows = s.users.map((name, u) => {
        const c = i.assign[u];
        return el('div', { class: 'line', 'data-drop': u, 'data-key': `row${u}`, tabindex: c == null ? 0 : undefined },
          el('b', { style: `color:${cssColor(u)}` }, name),
          el('span', { class: 'slot' }, c == null ? 'taruh kode di sini' : card(c)),
          reading ? cells(r.receivers[u]!.products) : el('span'),
          reading ? guessButtons(u, r) : el('span'));
      });
      const spare = r.receivers[s.users.length];
      const spareRow = spare && el('div', { class: 'line' },
        el('b', { style: `color:${css(0x9fb0dc)}` }, 'Kode lain'), el('span', { class: 'slot' }, el('span', { class: 'card still' }, codeText(spare.code))),
        cells(spare.products), guessButtons(s.users.length, r));
      const ready = i.guesses.every((g) => g !== null);
      const action = !reading ? null : i.opened && !r.passed
        ? el('button', { class: 'primary', type: 'button', 'data-key': 'go', onclick: () => set(nextBits(i)) }, 'Kirim bit baru')
        : el('button', { class: 'primary', type: 'button', 'data-key': 'go', disabled: !ready || i.opened, onclick: () => set({ opened: true }) }, 'Buka hasil');
      refill(board,
        reading && el('div', { class: 'line head' }, el('span', {}, 'Penerima'), el('span', {}, 'Kode'), el('span', {}, 'Sinyal di udara × kode'), el('span', {}, 'Tebak bitnya')),
        ...rows, spareRow,
        el('div', { class: 'tray-row', 'data-drop': 'rak' },
          ...s.codes.map((_, k) => (i.assign.includes(k) ? null : card(k))), el('span', { class: 'push' }), action));
    },
    finish() { done = true; lock.disable(); },
    dispose: off,
  };
}
