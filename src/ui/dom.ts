type Props = Record<string, string | number | boolean | EventListener | undefined>;

/** Membuat elemen. Kunci "on..." menjadi listener; teks selalu aman karena tidak memakai innerHTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Props = {}, ...children: (Node | string | null | undefined | false)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  node.append(...children.filter((c): c is Node | string => !!c));
  return node;
}

export const stars = (n: number): HTMLElement =>
  el('span', { class: 'stars', role: 'img', 'aria-label': `${n} dari 3 bintang` }, '★'.repeat(n), el('i', {}, '★'.repeat(3 - n)));
