/** Benda, label, dan animasi milik satu misi. Semuanya dibuang sekaligus saat misi ditutup. */
import { BoxGeometry, BufferGeometry, Group, InstancedMesh, Material, MathUtils, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { el } from '../ui/dom';
import type { Airport } from './airport';
import { glow, Kit, lit, shade, SignalMaterial } from './kit';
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

  /** Bayangan di tanah bandara. */
  ground(x: number, z: number, width: number, depth: number): void { this.add(shade(width, depth), x, 0.47, z); }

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
      if (o instanceof InstancedMesh) o.dispose();
      geometries.add(o.geometry);
      for (const m of [o.material].flat() as Material[]) if (m !== lit && m !== glow) materials.add(m);
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.group.removeFromParent();
  }
}

export interface Tag { node: HTMLElement; set(state: string, text?: string, tone?: string): void }

/** Papan chip: deretan balok yang naik dan turun dari garis tengah, dilewati garis waktu. */
export class Bars {
  readonly group = new Group();
  readonly material: SignalMaterial;
  private cursor: Mesh;
  private span: number;
  private bars: Mesh[];
  private goal: number[];
  jitter = 0;

  constructor(count: number, step: number, color: number, private unit: number, reach: number, frame: number) {
    this.material = new SignalMaterial(color);
    const box = new BoxGeometry(step * 0.78, 1, 0.8);
    this.goal = Array(count).fill(0);
    this.bars = this.goal.map((_, i) => {
      const bar = new Mesh(box, this.material);
      bar.position.x = (i - (count - 1) / 2) * step;
      this.group.add(bar);
      return bar;
    });
    const width = step * count + 0.9;
    const height = reach * 2 + 0.7;
    const line = new Mesh(new BoxGeometry(width - 0.5, 0.07, 0.9), new MeshBasicMaterial({ color: 0xeff3fc }));
    this.cursor = new Mesh(new BoxGeometry(0.07, height - 0.3, 0.1), new MeshBasicMaterial({ color: 0xeff3fc, transparent: true, opacity: 0.55 }));
    this.cursor.position.z = -0.35;
    this.span = step * count;
    // Papan berbingkai di atas dua tiang
    const stand = new Kit()
      .box(width, height, 0.3, 0x1a2750, 0, -height / 2, -0.62)
      .box(width + 0.3, 0.2, 0.55, frame, 0, height / 2, -0.6)
      .box(width + 0.3, 0.2, 0.55, 0x7a88ad, 0, -height / 2 - 0.2, -0.6);
    for (const s of [-1, 1]) {
      stand.box(0.2, height, 0.55, 0x7a88ad, s * (width / 2 + 0.05), -height / 2, -0.6);
      stand.box(0.26, 6.2 - height / 2, 0.3, 0x5a688f, s * width * 0.32, -6.2, -0.6);
      stand.box(0.9, 0.16, 1, 0x46557f, s * width * 0.32, -6.2, -0.6);
    }
    this.group.add(line, this.cursor, stand.mesh(lit));
  }

  set(values: readonly number[], color?: number): void {
    this.goal = this.bars.map((_, i) => values[i] ?? 0);
    if (color !== undefined) this.material.tint(color);
  }

  /** Garis waktu bergerak serentak di semua papan: chip ke-n dikirim bersamaan. */
  update(dt: number, t: number): void {
    const at = ((t * 0.22) % 1.15) * this.span;
    this.cursor.visible = at < this.span;
    this.cursor.position.x = at - this.span / 2;
    const k = 1 - Math.exp(-dt * 8);
    this.bars.forEach((bar, i) => {
      const shake = this.jitter * Math.sin(i * 12.9 + Math.floor(t * 9) * 4.1);
      const now = (bar.userData.h ?? 0) as number;
      const h = now + ((this.goal[i]! + shake) * this.unit - now) * k;
      bar.userData.h = h;
      bar.scale.y = Math.max(0.1, Math.abs(h));
      bar.position.y = h / 2;
      bar.scale.z = MathUtils.lerp(bar.scale.z, Math.abs(bar.position.x - this.cursor.position.x) < this.span / this.bars.length / 2 ? 1.9 : 1, k);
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
