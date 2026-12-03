/** Satu serat optik: cahaya semua server masuk bersamaan, lalu filter di ujung memilih satu panjang gelombang. */
import { CylinderGeometry, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import type { View } from '../../core/game';
import type { Airport } from '../../scene/airport';
import { glass, glow, Kit, lit } from '../../scene/kit';
import { COLORS, css, Props, STATUS } from '../../scene/props';
import type { Stage } from '../../scene/stage';
import { type ServerStatus, type WdmInput, type WdmResult, type WdmScenario } from './rules';

/** Warna ilustrasi menurut panjang gelombang; laser kembar berwarna sama. */
export function lightColor(s: WdmScenario, thz: number): number {
  const order = [...new Set(s.lasers)].sort((a, b) => a - b);
  return COLORS[order.indexOf(thz)]!;
}

const STATUS_TEXT: Record<ServerStatus, [string, string]> = {
  mati: ['Belum ada laser', ''], bentrok: ['Bercampur', 'bad'], hilang: ['Hilang', 'bad'],
  tertukar: ['Data orang lain', 'warn'], jernih: ['Jernih', 'good'],
};

export const statusText = (r: WdmResult, input: WdmInput, i: number): [string, string] =>
  r.statuses[i] === 'hilang' && input.filters[i] == null ? ['Belum ada filter', ''] : STATUS_TEXT[r.statuses[i]!];

const IN = new Vector3(5.5, 4, 1.5);
const OUT = new Vector3(21.5, 4, 1.5);
const UP = new Vector3(0, 1, 0);

export function mountScene(stage: Stage, airport: Airport, s: WdmScenario): View<WdmInput, WdmResult> {
  const props = new Props(stage, airport);
  const n = s.servers.length;
  stage.fly({ eye: new Vector3(13.5, 8, 44), look: new Vector3(13.5, 4.6, 0), fov: 18.5, aspect: 3 });

  const y = (i: number) => 1.7 + (i * 6.3) / (n - 1);
  const left = s.servers.map((_, i) => new Vector3(-4, y(n - 1 - i), 1.5));
  const right = s.servers.map((_, i) => new Vector3(31, y(n - 1 - i), 1.5));

  // Lemari server di kedua ujung, dan serat kaca di antaranya
  const rack = new Kit();
  const lights = new Kit();
  for (const x of [-5.6, 32.6]) {
    props.ground(x, 1.5, 6, 5);
    rack.box(2.6, 8.6, 2.4, 0x3a4a7a, x, 0.4, 1.5).box(3, 0.3, 2.8, 0x7a88ad, x, 9, 1.5).box(3, 0.3, 2.8, 0x7a88ad, x, 0.4, 1.5);
    // Lampu kecil di muka lemari
    for (let r = 0; r < 18; r++) for (let c = 0; c < 3; c++) if ((r * 5 + c * 3) % 4) lights.box(0.34, 0.09, 0.06, [0x7ff0a8, 0x79b8ff, 0xffd48a][(r + c) % 3]!, x - 0.7 + c * 0.7, 1.1 + r * 0.43, 2.76);
    for (let i = 0; i < n; i++) rack.box(2.7, 0.9, 2.5, 0x31426f, x, y(i) - 0.45, 1.5);
  }
  for (const x of [7, 13.5, 20]) rack.box(0.35, 3.2, 0.35, 0x7a88ad, x, 0.4, 1.5);
  props.add(rack.mesh(lit));
  props.add(lights.mesh(glow));
  const fibreGlass = new Mesh(new CylinderGeometry(0.85, 0.85, OUT.x - IN.x, 20, 1, true), glass(0xbfe9ff, 0.75));
  fibreGlass.rotation.z = Math.PI / 2;
  props.add(fibreGlass, (IN.x + OUT.x) / 2, 4, 1.5);

  const stick = new CylinderGeometry(1, 1, 1, 6, 1, true);
  const ray = () => props.add(new Mesh(stick, new MeshBasicMaterial({ transparent: true, depthWrite: false })));
  const rays = s.servers.map(() => ({ in: ray(), fibre: ray() }));
  const outs = s.servers.map(() => s.servers.map(() => ray()));
  const connect = (mesh: Mesh, a: Vector3, b: Vector3, r: number) => {
    const d = b.clone().sub(a);
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.scale.set(r, d.length(), r);
    mesh.quaternion.setFromUnitVectors(UP, d.normalize());
  };

  const ball = new SphereGeometry(0.3, 8, 6);
  const PULSES = 6;
  const pulses = s.servers.map(() => Array.from({ length: PULSES }, () => props.add(new Mesh(ball, new MeshBasicMaterial({ transparent: true })))));

  const send = s.servers.map((v, i) => props.tag(css(0x8ea2d2), v.name, () => left[i]!.clone().add(new Vector3(-6.4, -0.5, 0)), 124));
  const tags = s.servers.map((v, i) => props.tag(css(0x8ea2d2), v.name, () => right[i]!.clone().add(new Vector3(7, -0.5, 0)), 168));
  props.sign('satu serat optik', new Vector3(13.5, 5.3, 1.5)).classList.add('small');

  let result: WdmResult;
  let input: WdmInput;
  const lane = (i: number, at: Vector3) => at.clone().add(new Vector3(0, (i - (n - 1) / 2) * 0.36, 0));

  const colorOf = (i: number): number | null => {
    const card = input?.lasers[i];
    return card == null ? null : lightColor(s, s.lasers[card]!);
  };

  props.frame((_, t) => {
    if (!result) return;
    pulses.forEach((list, i) => {
      const color = colorOf(i);
      const targets = s.servers.map((_, j) => j).filter((j) => result.sources[j]!.includes(i));
      const path = [left[i]!, lane(i, IN), lane(i, OUT)];
      list.forEach((m, k) => {
        m.visible = color !== null;
        if (color === null) return;
        const p = ((t * 0.28 + k / PULSES + i * 0.07) % 1) * 3;
        const leg = Math.min(2, Math.floor(p));
        const f = p - leg;
        const clash = result.statuses[i] === 'bentrok';
        m.material.color.set(clash && Math.floor(t * 10 + k) % 2 ? STATUS.bad : color);
        m.material.opacity = 1;
        if (leg < 2) m.position.lerpVectors(path[leg]!, path[leg + 1]!, f);
        else if (targets.length) m.position.lerpVectors(path[2]!, right[targets[k % targets.length]!]!, f);
        else {
          // Tidak ada filter yang meloloskannya: cahaya berhenti dan padam.
          m.position.copy(path[2]!).add(new Vector3(f * 2.2, -f * f * 2.6, 0));
          m.material.opacity = 1 - f;
        }
      });
    });
  });

  return {
    render(r, next) {
      result = r;
      input = next;
      s.servers.forEach((_, i) => {
        const color = colorOf(i);
        const { in: a, fibre } = rays[i]!;
        a.visible = fibre.visible = color !== null;
        connect(a, left[i]!, lane(i, IN), 0.07);
        connect(fibre, lane(i, IN), lane(i, OUT), 0.09);
        for (const m of [a, fibre]) m.material.color.set(r.statuses[i] === 'bentrok' ? STATUS.bad : color ?? 0);
        a.material.opacity = 0.55;
        fibre.material.opacity = 0.8;
        outs[i]!.forEach((m, j) => {
          m.visible = r.sources[j]!.includes(i);
          connect(m, lane(i, OUT), right[j]!, 0.07);
          m.material.color.set(color ?? 0);
          m.material.opacity = 0.55;
        });
        send[i]!.node.style.setProperty('--c', css(color ?? 0x8ea2d2));
        send[i]!.set(color === null ? 'mati' : 'kirim');
        const [text, tone] = statusText(r, next, i);
        tags[i]!.set(text, r.received[i] || '· · ·', tone);
      });
    },
    finish() {},
    dispose: () => props.dispose(),
  };
}
