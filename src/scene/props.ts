/** Benda, label, dan animasi milik satu misi. Semuanya dibuang sekaligus saat misi ditutup. */
import { BoxGeometry, BufferGeometry, Color, Group, Material, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { el } from '../ui/dom';
import type { Airport } from './airport';
import { glow, Kit, lit } from './kit';
import type { Stage } from './stage';

/** Warna pengguna di semua misi. Merah, jingga, dan hijau disimpan untuk status. */
export const COLORS = [0x4cc9f0, 0xffd84d, 0xff8ac4, 0xb09bff, 0xf6efe0];
export const STATUS = { good: 0x67e0a0, warn: 0xffa552, bad: 0xff6b6b, off: 0x5a6a94 };
export const css = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;
export const cssColor = (i: number): string => css(COLORS[i]!);

export class Props {
  readonly group = new Group();
  private offs: (() => void)[] = [];

  constructor(private stage: Stage, airport: Airport) { airport.group.add(this.group); }

  add<T extends Object3D>(object: T, x = 0, y = 0, z = 0): T {
    object.position.set(x, y, z);
    this.group.add(object);
    return object;
  }

  /** Label kecil di atas benda: nama, status, dan satu baris isi. */
  tag(color: string, name: string, at: () => Vector3, width = 150): Tag {
    const state = el('span', { class: 'state' });
    const text = el('span', { class: 'msg' });
    const node = el('div', { class: 'craft', style: `--c:${color};width:${width}px` }, el('div', {}, el('b', {}, name), state), text);
    this.offs.push(this.stage.label(node, at));
    return {
      node,
      set(s, t = '', tone = '') {
        state.textContent = s;
        text.textContent = t;
        text.hidden = !t;
        node.dataset.tone = tone;
      },
    };
  }

  /** Tulisan besar tanpa kotak, misalnya tanda + dan =. */
  sign(text: string, at: Vector3): HTMLElement {
    const node = el('div', { class: 'op' }, text);
    this.offs.push(this.stage.label(node, () => at));
    return node;
  }

  frame(fn: (dt: number, t: number) => void): void { this.offs.push(this.stage.onFrame(fn)); }

  dispose(): void {
    this.offs.forEach((off) => off());
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      geometries.add(o.geometry);
      for (const m of [o.material].flat() as Material[]) if (m !== lit && m !== glow) materials.add(m);
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.group.removeFromParent();
  }
}

export interface Tag { node: HTMLElement; set(state: string, text?: string, tone?: string): void }

/** Deretan batang yang naik dan turun dari garis tengah; dipakai untuk chip dan antrean. */
export class Bars {
  readonly group = new Group();
  readonly material: MeshBasicMaterial;
  private bars: Mesh[];
  private goal: number[];
  jitter = 0;

  constructor(count: number, step: number, color: number, private unit = 1) {
    this.material = new MeshBasicMaterial({ color, transparent: true });
    const box = new BoxGeometry(step * 0.82, 1, 0.5);
    this.goal = Array(count).fill(0);
    this.bars = this.goal.map((_, i) => {
      const bar = new Mesh(box, this.material);
      bar.position.x = (i - (count - 1) / 2) * step;
      this.group.add(bar);
      return bar;
    });
    const line = new Mesh(new BoxGeometry(step * count + 0.4, 0.06, 0.55), new MeshBasicMaterial({ color: 0xeff3fc }));
    this.group.add(line);
  }

  set(values: readonly number[], color?: number): void {
    this.goal = this.bars.map((_, i) => values[i] ?? 0);
    if (color !== undefined) this.material.color.copy(new Color(color));
  }

  update(dt: number, t: number): void {
    const k = 1 - Math.exp(-dt * 8);
    this.bars.forEach((bar, i) => {
      const shake = this.jitter * Math.sin(i * 12.9 + Math.floor(t * 9) * 4.1);
      const now = (bar.userData.h ?? 0) as number;
      const h = now + ((this.goal[i]! + shake) * this.unit - now) * k;
      bar.userData.h = h;
      bar.scale.y = Math.max(0.1, Math.abs(h));
      bar.position.y = h / 2;
    });
  }
}

/** Petugas low-poly dengan koper dan antena kecil. */
export function createPerson(color: number): Mesh {
  return new Kit()
    .tube(0.3, 0.42, 1.1, color, 0, 0, 0, 8)
    .rock(0.32, 0xf0c9a4, { p: [0, 1.42, 0] }, 1)
    .tube(0.34, 0.36, 0.16, 0x22304f, 0, 1.56, 0, 8)
    .box(0.75, 0.62, 0.3, color, 0.85, 0.05, 0)
    .box(0.28, 0.12, 0.08, 0x22304f, 0.85, 0.67, 0)
    .tube(0.03, 0.04, 1.2, 0xd9e0ef, -0.36, 1, 0, 5)
    .mesh(lit);
}
