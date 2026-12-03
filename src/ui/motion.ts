/** Gerak kecil di panel. Semuanya mati kalau pemain meminta gerak dikurangi. */
import { el } from './dom';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function animate(node: Element | null, frames: Keyframe[], duration: number): void {
  if (!calm) node?.animate(frames, { duration, easing: 'cubic-bezier(.2, .9, .3, 1)' });
}

/** Kartu menempel di tempatnya. */
export const snap = (node: Element | null): void => animate(node, [
  { scale: 1.16, boxShadow: '0 0 0 0 #ffc72c' },
  { scale: 0.97, boxShadow: '0 0 0 5px #ffc72c99', offset: 0.45 },
  { scale: 1, boxShadow: '0 0 0 12px #ffc72c00' },
], 320);

/** Menyorot bagian panel yang harus dikerjakan sekarang, dan menegaskan kalimat sebab yang baru. */
export function guide(panel: HTMLElement, counting: boolean, done: boolean): void {
  const root = panel.firstElementChild as HTMLElement;
  root.dataset.step = done ? 'selesai' : counting ? 'hitung' : 'atur';
  const reason = root.querySelector<HTMLElement>('.reason')!;
  if (reason.dataset.said === reason.textContent) return;
  reason.dataset.said = reason.textContent ?? '';
  animate(reason, [{ opacity: 0.2, translate: '-10px 0' }, { opacity: 1, translate: '0 0' }], 240);
}

/** Bintang muncul satu per satu dan poinnya menghitung naik. Nilai akhirnya ada di data-total. */
export function award(score: { total: number; stars: number }, isRecord: boolean): HTMLElement[] {
  const points = el('span', { 'aria-hidden': true }, calm ? String(score.total) : '0');
  if (!calm) {
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, now - start) / 750);
      points.textContent = String(Math.round(score.total * (1 - (1 - k) ** 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  return [
    el('span', { class: 'stars award', role: 'img', 'aria-label': `${score.stars} dari 3 bintang` },
      ...[0, 1, 2].map((i) => el(i < score.stars ? 'b' : 'i', { style: `--i:${i}` }, '★'))),
    el('p', { class: 'score', 'data-total': score.total, 'aria-label': `${score.total} poin${isRecord ? ', rekor baru' : ''}` },
      points, el('small', { 'aria-hidden': true }, isRecord ? ' poin, rekor baru' : ' poin')),
  ];
}
