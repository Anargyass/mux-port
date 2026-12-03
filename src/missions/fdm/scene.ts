/** Menerjemahkan hasil aturan FDM menjadi gelombang, pesawat yang menunggu, dan pendaratan. */
import { CatmullRomCurve3, MathUtils, Quaternion, Vector3, type Mesh } from 'three';
import { RUNWAY_Z, stand, TOWER, TOWER_ANTENNA, type Airport } from '../../scene/airport';
import { createPlane } from '../../scene/plane';
import type { Stage } from '../../scene/stage';
import { Wave } from '../../scene/wave';
import { el } from '../../ui/dom';
import type { FdmInput, FdmResult, FdmScenario, SignalStatus } from './rules';

/** Warna pengguna. Merah, jingga, dan hijau disimpan untuk status. */
const COLORS = [0x4cc9f0, 0xffd84d, 0xff8ac4, 0xb09bff, 0xf6efe0];
export const cssColor = (i: number): string => `#${COLORS[i]!.toString(16).padStart(6, '0')}`;

export const STATUS_TEXT: Record<SignalStatus, string> = {
  jernih: 'Jernih', derau: 'Berderau', rusak: 'Tercampur', diam: 'Belum ada kanal', terpotong: 'Terpotong',
};

const SPACING = 11;
const FLIGHT = 6;
/** Tinggi pesawat menurut jaraknya dari menara, supaya gelombang tidak saling menutupi. */
const HEIGHT = [0, 12, 7.4, 9.8];
const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
const FORWARD = new Vector3(0, 0, 1);

interface Craft {
  mesh: Mesh;
  wave: Wave;
  station: Vector3;
  label: HTMLElement;
  text: HTMLElement;
  state: HTMLElement;
  /** 0 = berputar menunggu, 1 = terbang lurus. */
  calm: number;
  clear: boolean;
  landAt: number;
  path: CatmullRomCurve3 | null;
}

export interface FdmScene {
  render(result: FdmResult, input: FdmInput): void;
  land(result: FdmResult): void;
  dispose(): void;
}

export function mountScene(stage: Stage, airport: Airport, s: FdmScenario): FdmScene {
  const n = s.channels.length;
  // Menara di tengah; tempat tepat di atasnya dikosongkan supaya gelombangnya terbaca.
  const slots = [-1, 1, -2, 2, -3].slice(0, n).sort((a, b) => a - b);
  const first = slots[0]!;
  const last = slots[n - 1]!;
  const centre = TOWER.x + ((first + last) / 2) * SPACING;
  stage.topInset = 50;
  stage.fly({
    eye: new Vector3(centre, 13, 47), look: new Vector3(centre, 7.4, -4), fov: 27,
    aspect: ((last - first) * SPACING + 13) / 23,
  });

  let clock = 0;
  let landing = false;
  const point = new Vector3();
  const heading = new Quaternion();
  const turn = new Quaternion();

  const crafts: Craft[] = s.channels.map((c, i) => {
    const mesh = createPlane(COLORS[i]!);
    const station = new Vector3(TOWER.x + slots[i]! * SPACING, HEIGHT[Math.abs(slots[i]!)]!, -2);
    const wave = new Wave(TOWER_ANTENNA, COLORS[i]!);
    const text = el('span', { class: 'msg' });
    const state = el('span', { class: 'state' });
    const label = el('div', { class: 'craft', style: `--c:${cssColor(i)}` }, el('div', {}, el('b', {}, c.callsign), state), text);
    airport.group.add(mesh, wave.mesh);
    return { mesh, wave, station, label, text, state, calm: 0, clear: false, landAt: Infinity, path: null };
  });
  const offs = crafts.map((c) => stage.label(c.label, () => point.copy(c.mesh.position).addScaledVector(UP, 1.5)));

  /** Mengarahkan hidung pesawat tanpa membalik badannya. */
  const face = (c: Craft, dir: Vector3, roll: number, k: number) => {
    heading.setFromAxisAngle(UP, Math.atan2(dir.x, dir.z));
    heading.multiply(turn.setFromAxisAngle(RIGHT, -Math.atan2(dir.y, Math.hypot(dir.x, dir.z))));
    heading.multiply(turn.setFromAxisAngle(FORWARD, roll));
    c.mesh.quaternion.slerp(heading, k);
  };

  /** Menuju runway, mendarat, lalu parkir di apron. */
  const approach = (c: Craft, i: number) => new CatmullRomCurve3([
    c.mesh.position.clone(),
    new Vector3(Math.max(40, c.station.x + 8), 8.5, 3 + i * 0.3),
    new Vector3(40, 4.4, RUNWAY_Z), new Vector3(25, 0.95, RUNWAY_Z), new Vector3(4, 0.95, RUNWAY_Z),
    new Vector3(-21, 0.95, RUNWAY_Z), new Vector3(-25, 0.95, 6.4), new Vector3(-22, 0.95, 4.2),
    new Vector3(stand(i).x - 1.6, 0.95, 3.9), stand(i).setY(0.95),
  ], false, 'centripetal');

  const offFrame = stage.onFrame((dt, t) => {
    if (landing) clock += dt;
    crafts.forEach((c, i) => {
      const since = clock - c.landAt;
      if (since >= 0) {
        c.path ??= approach(c, i);
        const p = Math.min(1, since / FLIGHT);
        const u = 1 - (1 - p) ** 1.5;
        c.path.getPointAt(u, c.mesh.position);
        if (u < 0.995) face(c, c.path.getTangentAt(u), 0, 1 - Math.exp(-dt * 10));
        c.mesh.scale.setScalar(MathUtils.lerp(1.5, 1, Math.min(1, u * 1.8)));
      } else {
        c.calm = MathUtils.lerp(c.calm, c.clear ? 1 : 0, 1 - Math.exp(-dt * 3));
        const a = t * 1.25 + i * 1.7;
        const r = 1.7 * (1 - c.calm);
        c.mesh.position.set(c.station.x + Math.cos(a) * r, c.station.y + Math.sin(t * 1.4 + i) * 0.16, c.station.z + Math.sin(a) * r);
        point.set(-Math.sin(a) * (1 - c.calm) + c.calm, 0, Math.cos(a) * (1 - c.calm) + c.calm * 0.35);
        face(c, point, -0.32 * (1 - c.calm), 1 - Math.exp(-dt * 9));
        c.mesh.scale.setScalar(1.5);
      }
      if (since >= 0.4 && !c.label.classList.contains('gone')) {
        c.label.classList.add('gone');
        c.wave.set({ cycles: 6, noise: 0, mix: 0, other: COLORS[i]!, opacity: 0 });
      }
      c.wave.end.copy(c.mesh.position);
      c.wave.update(dt, t);
    });
  });

  const noise: Record<SignalStatus, (severity: number) => number> = {
    jernih: () => 0, diam: () => 0, terpotong: () => 0.5,
    derau: (v) => 0.3 + 0.3 * v,
    rusak: (v) => 0.45 + 0.4 * v,
  };

  return {
    render(result, input) {
      result.signals.forEach((r, i) => {
        const c = crafts[i]!;
        const pos = input.positions[i] ?? null;
        c.clear = r.status === 'jernih';
        c.label.dataset.status = r.status;
        c.state.textContent = STATUS_TEXT[r.status];
        c.text.textContent = r.received || '· · ·';
        c.wave.set({
          cycles: input.rented !== null && pos !== null ? 4 + 9 * (pos / input.rented) : 6,
          noise: noise[r.status](r.severity),
          mix: r.status === 'rusak' ? 1 : 0,
          other: COLORS[r.interferers[0] ?? i]!,
          opacity: r.status === 'diam' ? 0 : r.status === 'jernih' ? 1 : 0.8,
        });
      });
    },
    land(result) {
      landing = true;
      for (const e of result.events) if (e.type === 'mendarat') crafts[e.channel]!.landAt = e.t;
    },
    dispose() {
      offFrame();
      offs.forEach((off) => off());
      stage.topInset = 0;
      for (const c of crafts) {
        c.mesh.geometry.dispose();
        c.mesh.removeFromParent();
        c.wave.dispose();
      }
    },
  };
}
