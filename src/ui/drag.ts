/**
 * Seret kartu [data-drag] ke tempat [data-drop].
 * Tiga cara: tahan lalu geser; klik untuk mengambil lalu klik untuk menaruh; atau Enter di kartu lalu Enter di tempatnya.
 */
import { snap } from './motion';

interface Held { card: HTMLElement; id: string; ghost: HTMLElement; dx: number; dy: number; x: number; y: number; moved: boolean; carry: boolean }

export function dragDrop(root: HTMLElement, onDrop: (item: string, target: string | null) => void): () => void {
  let held: Held | null = null;
  let picked: string | null = null;

  const target = (x: number, y: number): HTMLElement | null => {
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]') ?? null;
    return hit && root.contains(hit) ? hit : null;
  };

  const mark = (node: HTMLElement | null) => {
    root.querySelectorAll('.over').forEach((n) => n !== node && n.classList.remove('over'));
    node?.classList.add('over');
  };

  /** Kartu terangkat, dan semua tempat yang bisa diisi menyala. */
  function lift(): void {
    if (!held?.ghost.hidden) return;
    held.ghost.hidden = false;
    held.card.classList.add('lifted');
    root.classList.add('dragging');
  }

  function lower(): void {
    held?.ghost.remove();
    held?.card.classList.remove('lifted');
    root.classList.remove('dragging');
    held = null;
    mark(null);
  }

  function drop(id: string, to: string | null): void {
    onDrop(id, to);
    if (to !== null && to !== 'rak') snap(root.querySelector(`[data-drop="${to}"] [data-drag]`));
  }

  function move(e: PointerEvent): void {
    if (!held) return;
    if (!held.moved && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 5) return;
    held.moved = true;
    lift();
    held.ghost.style.transform = `translate(${e.clientX - held.dx}px, ${e.clientY - held.dy}px)`;
    mark(target(e.clientX, e.clientY));
  }

  function release(x: number, y: number): void {
    if (!held) return;
    const { id } = held;
    lower();
    drop(id, target(x, y)?.dataset.drop ?? null);
  }

  const down = (e: PointerEvent) => {
    const other = (e.target as Element).closest<HTMLElement>('[data-drag]');
    if (held?.carry && other && !other.parentElement?.closest('[data-drop]:not([data-drop="rak"])')) cancel(); // ganti kartu
    else if (held?.carry) {
      e.preventDefault();
      e.stopPropagation();
      release(e.clientX, e.clientY);
      return;
    }
    const card = (e.target as Element).closest<HTMLElement>('[data-drag]');
    if (held || !card || !root.contains(card) || card.matches(':disabled') || e.button !== 0) return;
    e.preventDefault();
    card.focus({ preventScroll: true });
    const box = card.getBoundingClientRect();
    const ghost = card.cloneNode(true) as HTMLElement;
    ghost.removeAttribute('data-drag');
    ghost.classList.add('ghost');
    ghost.style.width = `${box.width}px`;
    ghost.style.height = `${box.height}px`;
    ghost.style.transform = `translate(${box.x}px, ${box.y}px)`;
    ghost.hidden = true;
    document.body.append(ghost);
    held = { card, id: card.dataset.drag!, ghost, dx: e.clientX - box.x, dy: e.clientY - box.y, x: e.clientX, y: e.clientY, moved: false, carry: false };
  };

  const up = (e: PointerEvent) => {
    if (!held || held.carry) return;
    move(e);
    // Klik yang sedikit bergeser tetap dihitung sebagai klik.
    if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 12) release(e.clientX, e.clientY);
    else {
      held.carry = true;
      lift();
    }
  };

  const cancel = lower;

  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { picked = null; cancel(); }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    cancel();
    const node = e.target as HTMLElement;
    const place = node.closest<HTMLElement>('[data-drop]');
    const card = node.closest<HTMLElement>('[data-drag]');
    if (picked !== null && place) {
      const id = picked;
      picked = null;
      drop(id, place.dataset.drop!);
    } else if (card) {
      picked = card.dataset.drag!;
      root.querySelectorAll('.picked').forEach((n) => n.classList.remove('picked'));
      card.classList.add('picked');
    } else return;
    e.preventDefault();
  };

  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', cancel);
  addEventListener('pointerdown', down, true);
  root.addEventListener('keydown', key);
  return () => {
    cancel();
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', cancel);
    removeEventListener('pointerdown', down, true);
    root.removeEventListener('keydown', key);
  };
}

/** Mengganti isi tanpa membuat pengguna keyboard kehilangan fokus. Elemen dikenali dari data-key. */
export function refill(host: HTMLElement, ...nodes: (Node | string | null | undefined | false)[]): void {
  const key = host.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined;
  host.replaceChildren(...nodes.filter((n): n is Node | string => !!n));
  if (key) host.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
}
