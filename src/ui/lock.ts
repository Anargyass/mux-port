/** Kolom kiri panel: fakta misi, satu angka hitungan yang dikunci, dan petunjuk. */
import { parseNumber } from '../core/number';
import { el } from './dom';

export interface LockOptions {
  facts: [name: string, value: string][];
  label: string;
  unit: string;
  action: string;
  hints: string[];
  /** null kalau boleh dikunci, atau alasan penolakan. */
  check(value: number | null): string | null;
  lock(value: number): void;
  hint(): void;
}

export interface NumberLock {
  node: HTMLElement;
  update(locked: number | null, hintsUsed: number): void;
  disable(): void;
}

export function numberLock(o: LockOptions): NumberLock {
  let current: number | null = null;
  const field = el('input', { id: 'lock', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', 'aria-describedby': 'lock-error' });
  const error = el('p', { id: 'lock-error', class: 'error', role: 'alert' });
  const submit = el('button', { class: 'primary', type: 'submit' }, o.action);
  const hintText = el('p', { class: 'hint' });
  const hintButton = el('button', { class: 'link', type: 'button', onclick: () => o.hint() }, 'Petunjuk (−10 poin)');
  const node = el('form', {
    class: 'rent',
    onsubmit: (e) => {
      e.preventDefault();
      const value = parseNumber(field.value);
      const problem = value === null ? 'Isi dengan angka, misalnya 12,5.' : o.check(value);
      error.textContent = problem ?? '';
      if (problem) field.focus();
      else if (value !== current) o.lock(value!);
    },
  },
    el('dl', { class: 'facts' }, ...o.facts.map(([name, value]) => el('div', {}, el('dt', {}, name), el('dd', {}, value)))),
    el('label', { for: 'lock' }, o.label),
    el('div', { class: 'row' }, el('span', { class: 'unit' }, field, o.unit), submit),
    error, hintText, hintButton);

  return {
    node,
    update(locked, hintsUsed) {
      current = locked;
      submit.textContent = locked === null ? o.action : 'Ganti (−15)';
      hintText.textContent = hintsUsed ? o.hints[Math.min(hintsUsed, o.hints.length) - 1]! : '';
      hintButton.hidden = hintsUsed >= o.hints.length;
    },
    disable() { field.disabled = submit.disabled = hintButton.disabled = true; },
  };
}
