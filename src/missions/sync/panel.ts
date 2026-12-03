/** Susun satu frame dengan menyeret maskapai ke slot. */
import type { View } from '../../core/game';
import { cssColor } from '../../scene/props';
import { el } from '../../ui/dom';
import { dragDrop, refill } from '../../ui/drag';
import { numberLock } from '../../ui/lock';
import { checkLink, MAX_SLOTS, placeSlot, removeSlot, type SyncInput, type SyncResult, type SyncScenario } from './rules';

export function mountPanel(host: HTMLElement, s: SyncScenario, set: (c: Partial<SyncInput>) => void): View<SyncInput, SyncResult> {
  let input: SyncInput;
  let done = false;

  const lock = numberLock({
    facts: [['Maskapai', String(s.sources.length)], ['Data tiap maskapai', `${s.rate} kbps`]],
    label: 'Berapa laju link supaya semua data muat?', unit: 'kbps', action: 'Kunci link',
    hints: ['Semua sumber mengirim dengan laju sama, dan setiap sumber punya satu slot per frame.', `${s.sources.length} × ${s.rate} = … kbps`],
    check: (v) => checkLink(s, v),
    lock: (link) => set({ link, locks: input.locks + 1 }),
    hint: () => set({ hintsUsed: input.hintsUsed + 1 }),
  });
  const reason = el('p', { class: 'reason', role: 'status' });
  const board = el('div', { class: 'frame-board' });
  host.append(el('div', { class: 'ctl' }, lock.node, el('div', { class: 'spectrum' }, reason, board)));

  // Kartu "s2" diambil dari rak (bisa dipakai berkali-kali), "p1" sudah ada di frame.
  const off = dragDrop(board, (card, target) => {
    if (done || input.link === null) return;
    const i = Number(card.slice(1));
    const at = target === null || target === 'rak' ? null : Number(target);
    if (card[0] === 's') { if (at !== null) set(placeSlot(input, i, at)); return; }
    const owner = input.frame[i]!;
    const without = removeSlot(input, i);
    if (at === null) set(without);
    else if (at !== i) {
      const frame = [...without.frame];
      frame.splice(Math.min(at, frame.length), 0, owner);
      set({ frame });
    }
  });

  const card = (id: string, owner: number) => el('button', {
    class: 'card', type: 'button', 'data-drag': id, 'data-key': id, disabled: done || input.link === null, style: `--c:${cssColor(owner)}`,
  }, s.sources[owner]!.name);

  return {
    render(r, i) {
      input = i;
      reason.textContent = r.reason;
      reason.dataset.tone = r.tone;
      lock.update(i.link, i.hintsUsed);
      const size = Math.max(s.sources.length + 1, i.frame.length + 1);
      refill(board,
        el('p', { class: 'caption' }, 'Satu frame, diulang terus dari kiri ke kanan'),
        el('div', { class: 'frame' }, ...Array.from({ length: Math.min(MAX_SLOTS, size) }, (_, k) =>
          el('div', { class: `seat${k < i.frame.length ? ' full' : ''}`, 'data-drop': k, 'data-key': `seat${k}`, tabindex: k < i.frame.length ? undefined : 0 },
            el('small', {}, `slot ${k + 1}`), k < i.frame.length ? card(`p${k}`, i.frame[k]!) : el('span', { class: 'slot' }, '+')))),
        el('div', { class: 'tray-row', 'data-drop': 'rak' }, ...s.sources.map((_, k) => card(`s${k}`, k)),
          el('span', { class: 'push' }), el('span', { class: 'caption' }, 'Tarik kartu keluar dari frame untuk melepasnya')));
    },
    finish() { done = true; lock.disable(); },
    dispose: off,
  };
}
