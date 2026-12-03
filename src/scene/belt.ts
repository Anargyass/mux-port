/** Runway sebagai jalur bersama: slot waktu lewat terus, dan pesawat (potongan data) naik ke slotnya. */
import { BoxGeometry, MathUtils, Mesh, MeshBasicMaterial, Vector3, type BufferGeometry } from 'three';
import { RUNWAY_Z } from './airport';
import { Kit, shade, SignalMaterial } from './kit';
import { createPlane } from './plane';
import { COLORS, STATUS, type Props } from './props';

export interface BeltSlot {
  /** Detik saat slot masuk runway. */
  t: number;
  /** Warna slot; abu-abu kalau tidak dipesan siapa pun. */
  owner: number | null;
  /** Pesawat yang naik, atau null kalau slot lewat kosong. */
  plane: number | null;
  /** Tempat pesawat menunggu. */
  from: Vector3 | null;
  /** Slot membawa alamat (Stat TDM). */
  address?: boolean;
}

/** Baki 1 x 1 dengan pinggiran, untuk slot waktu dan tempat menunggu. */
export function trayGeometry(): BufferGeometry {
  const k = new Kit().box(1, 0.14, 1, 0xffffff, 0, 0, 0);
  for (const s of [-1, 1]) k.box(1, 0.46, 0.05, 0xffffff, 0, 0, s * 0.475).box(0.03, 0.34, 1, 0xffffff, s * 0.485, 0, 0);
  return k.geometry();
}

const SPEED = 12;
const START = -34;
const LIFT = 14;
const END = 46;
const EAST = Math.PI / 2;

export class Belt {
  private plates: { mesh: Mesh<BufferGeometry, SignalMaterial>; tip: Mesh }[] = [];
  private planes: Mesh[][] = COLORS.map(() => []);
  private usedPlanes = COLORS.map(() => 0);
  private tray = trayGeometry();
  private card = new BoxGeometry(1, 1, 1);
  private dark = shade(3.6, 4.2);
  private white = new MeshBasicMaterial({ color: 0xffffff });
  private pos = new Vector3();

  constructor(private props: Props) {}

  /** Detik sejak masuk sampai slot lewat di x. */
  static reach(x: number): number { return (x - START) / SPEED; }
  static readonly exit = Belt.reach(LIFT);

  begin(): void { this.usedPlanes.fill(0); }

  plane(owner: number, pos: Vector3, yaw = 0, scale = 0.8, pitch = 0): void {
    const pool = this.planes[owner]!;
    const i = this.usedPlanes[owner]!++;
    let mesh = pool[i];
    if (!mesh) {
      mesh = pool[0] ? new Mesh(pool[0].geometry, pool[0].material) : createPlane(COLORS[owner]!);
      const under = new Mesh(this.dark.geometry, this.dark.material);
      under.rotation.x = -Math.PI / 2;
      under.position.y = -0.42;
      mesh.add(under);
      pool.push(this.props.add(mesh));
    }
    mesh.visible = true;
    mesh.children[0]!.visible = pos.y < 1.2;
    mesh.position.copy(pos);
    mesh.rotation.set(pitch, yaw, 0, 'YXZ');
    mesh.scale.setScalar(scale);
  }

  /** Menggambar semua slot yang sedang lewat. `gap` = detik antar slot. */
  slots(list: readonly BeltSlot[], clock: number, gap: number, board: (s: BeltSlot) => number): void {
    const length = Math.min(gap * SPEED, 14);
    const scale = Math.min(0.85, length / 4.4);
    let n = 0;
    for (const s of list) {
      const x = START + (clock - s.t) * SPEED;
      if (x < START || x > END) continue;
      if (x < 29) {
        const p = (this.plates[n++] ??= this.plate());
        p.mesh.visible = true;
        p.mesh.position.set(x, 0.46, RUNWAY_Z);
        p.mesh.scale.set(length * 0.88, 1, 4.3);
        const filled = s.plane !== null && x >= board(s);
        const tint = s.owner ?? (filled ? s.plane : null);
        p.mesh.material.tint(tint === null ? STATUS.off : COLORS[tint]!);
        p.mesh.material.opacity = filled ? 0.95 : 0.72;
        p.tip.visible = !!s.address && filled;
        p.tip.scale.x = 0.3 / (length * 0.88);
      }
      if (s.plane === null || x < board(s)) continue;
      const k = MathUtils.smoothstep((x - board(s)) / 5, 0, 1);
      const up = Math.max(0, x - LIFT);
      this.pos.set(x, 0.95 + up * up * 0.011, RUNWAY_Z);
      if (s.from) this.pos.lerpVectors(s.from, this.pos, k);
      this.plane(s.plane, this.pos, EAST * k, scale, -Math.min(0.35, up * 0.03));
    }
    for (; n < this.plates.length; n++) this.plates[n]!.mesh.visible = false;
  }

  end(): void {
    this.planes.forEach((pool, o) => pool.forEach((m, i) => { if (i >= this.usedPlanes[o]!) m.visible = false; }));
  }

  private plate() {
    const mesh = new Mesh(this.tray, new SignalMaterial(STATUS.off));
    // Alamat: papan putih tegak di ujung depan slot
    const tip = new Mesh(this.card, this.white);
    tip.scale.set(0.2, 0.9, 0.84);
    tip.position.set(0.44, 0.5, 0);
    mesh.add(tip);
    return { mesh: this.props.add(mesh), tip };
  }
}
