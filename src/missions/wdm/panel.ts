/** Pasang laser di pengirim, hitung satu panjang gelombang, lalu pasang filter di penerima. */
import { formatNumber } from '../../core/number';
import type { View } from '../../core/game';
import { css } from '../../scene/props';
import { el } from '../../ui/dom';
import { dragDrop, refill } from '../../ui/drag';
import { numberLock } from '../../ui/lock';
import { checkLambda, placeFilter, placeLaser, type WdmInput, type WdmResult, type WdmScenario } from './rules';
import { lightColor, statusText } from './scene';

export function mountPanel(host: HTMLElement, s: WdmScenario, set: (c: Partial<WdmInput>) => void): View<WdmInput, WdmResult> {
  let input: WdmInput;
  let ready = false;
  let done = false;
  const thz = (f: number) => `${formatNumber(f)} THz`;

  const lock = numberLock({
    facts: [['Serat optik', '1'], ['Cepat cahaya (c)', '3 × 10⁸ m/s'], ['Frekuensi laser (f)', thz(s.reference)]],
    label: `Berapa panjang gelombang laser ${thz(s.reference)}?`, unit: 'nm', action: 'Kunci λ',
    hints: ['λ = c ÷ f. Dengan f dalam THz, hasilnya langsung dalam nm kalau c ditulis 300.000.', `300.000 ÷ ${formatNumber(s.reference)} = … nm`],
    check: checkLambda,
    lock: (lambda) => set({ lambda, locks: input.locks + 1 }),
    hint: () => set({ hintsUsed: input.hintsUsed + 1 }),
  });
  const reason = el('p', { class: 'reason', role: 'status' });
  const board = el('div', { class: 'wdm' });
  host.append(el('div', { class: 'ctl' }, lock.node, el('div', { class: 'spectrum' }, reason, board)));

  // Kartu "l1" = laser, "f1" = filter. Tempat "l0" dan "f0" = milik server ke-0.
  const off = dragDrop(board, (card, target) => {
    if (done) return;
    const server = target && target !== 'rak' ? Number(target.slice(1)) : null;
    if (server !== null && target![0] !== card[0]) return;
    const i = Number(card.slice(1));
    if (card[0] === 'l') set(placeLaser(s, input, server, i));
    else if (ready) set(placeFilter(s, input, server, i));
  });

  const laser = (i: number) => el('button', {
    class: 'card', type: 'button', 'data-drag': `l${i}`, 'data-key': `l${i}`, disabled: done, style: `--c:${css(lightColor(s, s.lasers[i]!))}`,
  }, thz(s.lasers[i]!));
  const filter = (i: number) => el('button', {
    class: 'card', type: 'button', 'data-drag': `f${i}`, 'data-key': `f${i}`, disabled: done,
  }, `${s.filters[i]!} nm`);
  const seat = (kind: string, i: number, card: number | null | undefined, text: string) =>
    el('span', { class: 'slot drop', 'data-drop': `${kind}${i}`, 'data-key': `seat${kind}${i}`, tabindex: card == null ? 0 : undefined },
      card == null ? text : kind === 'l' ? laser(card) : filter(card));

  return {
    render(r, i) {
      input = i;
      ready = r.ready;
      reason.textContent = r.reason;
      reason.dataset.tone = r.tone;
      lock.update(i.lambda, i.hintsUsed);
      refill(board,
        el('div', { class: 'wdm-line head' }, el('span', {}, 'Server'), el('span', {}, 'Laser pengirim'), el('span', {}), el('span', {}, 'Filter penerima'), el('span', {}, 'Hasil')),
        ...s.servers.map((v, k) => {
          const [text, tone] = statusText(r, i, k);
          return el('div', { class: 'wdm-line' },
            el('b', {}, v.name), seat('l', k, i.lasers[k], 'taruh laser'), el('span', { class: 'fibre' }),
            seat('f', k, i.filters[k], ready ? 'taruh filter' : '…'),
            el('span', { class: 'answer', 'data-tone': tone }, text));
        }),
        el('div', { class: 'tray-row', 'data-drop': 'rak' },
          el('span', { class: 'caption' }, 'Laser'), ...s.lasers.map((_, k) => (i.lasers.includes(k) ? null : laser(k))),
          el('span', { class: 'push' }), el('span', { class: 'caption' }, 'Filter'),
          ...(ready ? s.filters.map((_, k) => (i.filters.includes(k) ? null : filter(k))) : [el('span', { class: 'caption' }, 'terbuka setelah λ tepat')])));
    },
    finish() { done = true; lock.disable(); },
    dispose: off,
  };
}
