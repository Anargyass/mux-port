/** Potongan sinyal melompat antar kanal. Penerima hanya menangkap yang cocok kanal dan waktunya. */
import { CylinderGeometry, InstancedMesh, Mesh, Object3D, TetrahedronGeometry, TorusGeometry, Vector3 } from 'three';
import type { View } from '../../core/game';
import type { Airport } from '../../scene/airport';
import { glass, Kit, lit, SignalMaterial } from '../../scene/kit';
import { COLORS, css, Props, STATUS } from '../../scene/props';
import type { Stage } from '../../scene/stage';
import { CHANNELS, HOPS, type SpreadInput, type SpreadResult, type SpreadScenario } from './rules';

/** Detik per lompatan (diperlambat supaya terlihat). */
const STEP = 0.85;
const FROM = 4;
const TO = 27;
const SPEED = 11;
const TRAVEL = (TO - FROM) / SPEED;
const LOOP = HOPS * STEP + TRAVEL + 1.6;
const Z = 1.5;
const SHARDS = 26;

export function mountScene(stage: Stage, airport: Airport, s: SpreadScenario): View<SpreadInput, SpreadResult> {
  const props = new Props(stage, airport);
  stage.fly({ eye: new Vector3(20, 11.5, 43), look: new Vector3(15.5, 4.9, 0), fov: 18.5, aspect: 3.05 });
  const y = (c: number) => 1.6 + c * 0.98;
  const middle = (FROM + TO) / 2;

  // Tiang pemancar dan penerima
  const masts = new Kit();
  for (const x of [FROM - 1.4, TO + 1.6]) {
    props.ground(x, Z, 5, 4);
    masts.box(2.4, 0.5, 2.4, 0x46557f, x, 0.4, Z);
    for (let i = 0; i < 8; i++) masts.box(0.7 - i * 0.03, 1, 0.7 - i * 0.03, i % 2 ? 0xf2f4fa : 0xe0685e, x, 0.9 + i, Z);
    for (let c = 0; c < CHANNELS; c++) masts.box(0.9, 0.12, 0.12, 0x7a88ad, x + (x < middle ? 0.7 : -0.7), y(c) - 0.06, Z);
  }
  props.add(masts.mesh(lit));

  // Kanal sebagai tabung kaca, jadi sinyal terlihat lewat di dalamnya
  const pipe = new CylinderGeometry(0.43, 0.43, 1, 14, 1, true).rotateZ(Math.PI / 2);
  const air = glass(0x8fb4ff, 0.5);
  for (let c = 0; c < CHANNELS; c++) props.add(new Mesh(pipe, air), middle, y(c), Z).scale.x = TO - FROM;

  const jam = props.add(new Mesh(pipe, glass(STATUS.bad, 1)), middle, 0, Z);
  jam.scale.set(TO - FROM, 1.08, 1.08);
  const shards = props.add(new InstancedMesh(new TetrahedronGeometry(0.2), new SignalMaterial(STATUS.bad), SHARDS));
  shards.frustumCulled = false;
  const one = new Object3D();

  // Cincin menandai kanal yang sedang dipakai pemancar dan didengar penerima
  const hoop = new TorusGeometry(0.56, 0.11, 8, 20).rotateY(Math.PI / 2);
  const ring = (color: number, x: number) => props.add(new Mesh(hoop, new SignalMaterial(color)), x, y(0), Z);
  const voice = ring(COLORS[0]!, FROM - 0.1);
  const gate = ring(0xeff3fc, TO + 0.1);

  const pulse = new CylinderGeometry(0.3, 0.3, 1, 10).rotateZ(Math.PI / 2);
  const parts = Array.from({ length: HOPS }, () => props.add(new Mesh(pulse, new SignalMaterial(COLORS[0]!))));

  const tx = props.tag(css(COLORS[0]!), 'Pemancar', () => new Vector3(FROM - 8.4, 5.2, Z), 178);
  const rx = props.tag(css(0xeff3fc), 'Penerima', () => new Vector3(TO + 8.4, 5.2, Z), 178);
  const foe = props.tag(css(STATUS.bad), 'Pengacau', () => new Vector3(middle, (jam.visible ? jam.position.y : 4) + 0.6, Z), 92);

  let result: SpreadResult | null = null;
  let clock = 0;
  let last = -1;
  props.frame((dt, t) => {
    if (!result) return;
    clock = (clock + dt) % LOOP;
    const quick = 1 - Math.exp(-dt * 22);
    const speak = Math.floor(clock / STEP);
    const hear = Math.floor((clock - TRAVEL) / STEP);
    const now = result.hops[speak];
    const at = result.hops[Math.max(0, Math.min(HOPS - 1, hear))]!;
    voice.visible = !!now && now.channel !== null;
    if (voice.visible) voice.position.y += (y(now!.channel!) - voice.position.y) * quick;
    gate.visible = at.listen !== null;
    if (gate.visible) gate.position.y += (y(at.listen!) - gate.position.y) * quick;

    shards.visible = jam.visible;
    if (shards.visible) {
      const beat = stage.calm ? 0 : Math.floor(t * 14);
      for (let i = 0; i < SHARDS; i++) {
        const r = (k: number) => Math.abs(Math.sin((i + 1) * k + beat * (i % 3 ? 1.3 : 0.4)));
        one.position.set(FROM + 0.6 + ((i + r(12.9) * 0.8) / SHARDS) * (TO - FROM - 1.2), jam.position.y + (r(78.2) - 0.5) * 0.75, Z + (r(37.7) - 0.3) * 0.7);
        one.rotation.set(r(3) * 6, r(5) * 6, 0);
        one.scale.setScalar(0.5 + r(9.1) * 0.8);
        one.updateMatrix();
        shards.setMatrixAt(i, one.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
    }

    parts.forEach((m, i) => {
      const hop = result!.hops[i]!;
      const x = FROM + (clock - i * STEP) * SPEED;
      const size = STEP * SPEED * 0.8;
      m.visible = hop.channel !== null && x > FROM && x - size < TO;
      if (!m.visible) return;
      const a = Math.max(FROM, x - size);
      const b = Math.min(TO, x);
      m.position.set((a + b) / 2, y(hop.channel!), Z);
      m.scale.x = Math.max(0.05, b - a);
      const arrived = x >= TO;
      m.material.tint(hop.status === 'terganggu' ? STATUS.bad : arrived ? (hop.status === 'jernih' ? STATUS.good : STATUS.off) : COLORS[0]!);
    });

    const heard = Math.max(0, Math.min(HOPS, hear + 1));
    if (heard === last) return;
    last = heard;
    const text = result.received.slice(0, heard).padEnd(HOPS, ' ');
    const readable = result.received.replace(/[·#]/g, '').length >= HOPS - 1;
    rx.set(heard < HOPS ? 'mendengar' : readable ? 'terbaca' : 'tidak terbaca', text, heard < HOPS ? '' : readable ? 'good' : 'bad');
  });

  return {
    render(r) {
      result = r;
      clock = 0;
      last = -1;
      jam.visible = r.jammed !== null;
      foe.node.classList.toggle('gone', r.jammed === null);
      if (r.jammed !== null) jam.position.y = y(r.jammed);
      tx.set(r.width ? `${r.width} kanal` : 'diam', s.message);
    },
    finish() {},
    dispose: () => props.dispose(),
  };
}
