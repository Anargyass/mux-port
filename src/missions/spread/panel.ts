/** Pasang pola lompatan, samakan waktunya, dan lihat hasilnya di kisi kanal x waktu. */
import type { View } from '../../core/game';
import { el } from '../../ui/dom';
import { dragDrop, refill } from '../../ui/drag';
import { numberLock } from '../../ui/lock';
import { CHANNELS, checkRate, HOPS, type Pattern, type SpreadInput, type SpreadResult, type SpreadScenario } from './rules';

export function mountPanel(host: HTMLElement, s: SpreadScenario, set: (c: Partial<SpreadInput>) => void): View<SpreadInput, SpreadResult> {
  let input: SpreadInput;
  let done = false;

  const lock = numberLock({
    facts: [['Lama di satu kanal (T)', `${s.dwell} ms`], ['Kanal tersedia', String(CHANNELS)]],
    label: 'Berapa kali sinyal berpindah kanal tiap detik?', unit: 'kali', action: 'Kunci',
    hints: ['Satu detik = 1000 ms. Sinyal menetap selama T ms di setiap kanal.', `1000 ÷ ${s.dwell} = … kali per detik`],
    check: checkRate,
    lock: (rate) => set({ rate, locks: input.locks + 1 }),
    hint: () => set({ hintsUsed: input.hintsUsed + 1 }),
  });
  const reason = el('p', { class: 'reason', role: 'status' });
  const board = el('div', { class: 'spread' });
  host.append(el('div', { class: 'ctl' }, lock.node, el('div', { class: 'spectrum' }, reason, board)));

  // Kartu pola boleh dipakai di kedua tempat sekaligus.
  const off = dragDrop(board, (card, target) => {
    if (done) return;
    const [kind, i] = [card[0], Number(card.slice(1))];
    const from = kind === 'p' ? null : kind === 't' ? 'sender' : 'receiver';
    if (target === 'sender' || target === 'receiver') set({ ...(from && from !== target ? { [from]: null } : {}), [target]: i });
    else if (from) set({ [from]: null });
  });

  /** Gambar kecil pola: satu kotak per lompatan. */
  const thumb = (p: Pattern) => el('span', { class: 'thumb', 'aria-hidden': 'true' },
    ...p.channels.map((c, t) => el('i', { style: `left:${(t / HOPS) * 100}%;bottom:${(c / CHANNELS) * 100}%` })));
  const card = (kind: string, i: number) => el('button', {
    class: 'card pattern', type: 'button', 'data-drag': `${kind}${i}`, 'data-key': `${kind}${i}`, disabled: done,
    'aria-label': `${s.patterns[i]!.name}, kanal ${s.patterns[i]!.channels.map((c) => c + 1).join(', ')}`,
  }, thumb(s.patterns[i]!), kind === 'p' ? s.patterns[i]!.name.slice(-1) : s.patterns[i]!.name);

  const seat = (name: string, key: 'sender' | 'receiver', value: number | null) =>
    el('div', { class: 'seat pattern-seat', 'data-drop': key, 'data-key': key, tabindex: value === null ? 0 : undefined },
      el('small', {}, name), value === null ? el('span', { class: 'slot' }, 'taruh pola') : card(key === 'sender' ? 't' : 'r', value));

  return {
    render(r, i) {
      input = i;
      reason.textContent = r.reason;
      reason.dataset.tone = r.tone;
      lock.update(i.rate, i.hintsUsed);
      const shift = (by: number) => el('button', {
        type: 'button', 'data-key': `by${by}`, disabled: done || i.receiver === null, 'aria-label': by < 0 ? 'Mundurkan waktu penerima' : 'Majukan waktu penerima',
        onclick: () => set({ shift: (i.shift + by + HOPS) % HOPS }),
      }, by < 0 ? '◀' : '▶');
      const grid = el('div', { class: 'grid', role: 'img', 'aria-label': `Pesan diterima: ${r.received}` });
      for (let c = CHANNELS - 1; c >= 0; c--) for (let t = 0; t < HOPS; t++) {
        const h = r.hops[t]!;
        grid.append(el('i', {
          class: `${h.channel === c ? `tx ${h.status}` : ''} ${h.listen === c ? 'rx' : ''} ${r.jammed === c ? 'jam' : ''}`,
        }, h.channel === c ? s.message[t]! : ''));
      }
      refill(board,
        el('div', { class: 'spread-left' },
          el('div', { class: 'seats' }, seat('Pemancar', 'sender', i.sender), seat('Penerima', 'receiver', i.receiver)),
          el('div', { class: 'tray-row' }, el('b', {}, 'Waktu penerima'), el('span', { class: 'stepper' }, shift(-1), el('output', {}, `+${i.shift}`), shift(1))),
          el('div', { class: 'tray-row', 'data-drop': 'rak' }, el('b', {}, 'Pola'), ...s.patterns.map((_, k) => card('p', k)))),
        el('div', { class: 'grid-box' }, grid,
          el('p', { class: 'caption legend' }, el('i', { class: 'tx jernih' }), 'pemancar', el('i', { class: 'rx' }), 'penerima', el('i', { class: 'jam' }), 'pengacau',
            el('span', { class: 'push' }), 'kanal ↑  waktu →')));
    },
    finish() { done = true; lock.disable(); },
    dispose: off,
  };
}
