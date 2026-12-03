/** Runway sebagai jalur bersama: slot waktu lewat terus, dan pesawat (potongan data) naik ke slotnya. */
import { BoxGeometry, MathUtils, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { RUNWAY_Z } from './airport';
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

const SPEED = 12;
const START = -34;
const LIFT = 14;
const END = 46;
const EAST = Math.PI / 2;

export class Belt {
  private plates: { mesh: Mesh<BoxGeometry, MeshBasicMaterial>; tip: Mesh }[] = [];
  private planes: Mesh[][] = COLORS.map(() => []);
  private usedPlanes = COLORS.map(() => 0);
  private box = new BoxGeometry(1, 0.06, 4.2);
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
      pool.push(this.props.add(mesh));
    }
    mesh.visible = true;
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
        p.mesh.position.set(x, 0.5, RUNWAY_Z);
        p.mesh.scale.x = length * 0.86;
        const filled = s.plane !== null && x >= board(s);
        const tint = s.owner ?? (filled ? s.plane : null);
        p.mesh.material.color.set(tint === null ? STATUS.off : COLORS[tint]!);
        p.mesh.material.opacity = filled ? 0.75 : 0.42;
        p.tip.visible = !!s.address && filled;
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
    const mesh = new Mesh(this.box, new MeshBasicMaterial({ transparent: true }));
    const tip = new Mesh(this.box, this.white);
    tip.scale.set(0.2, 2, 1);
    tip.position.x = 0.4;
    mesh.add(tip);
    return { mesh: this.props.add(mesh), tip };
  }
}
