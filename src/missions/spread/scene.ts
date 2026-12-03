/** Potongan sinyal melompat antar kanal. Penerima hanya menangkap yang cocok kanal dan waktunya. */
import { BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { View } from '../../core/game';
import type { Airport } from '../../scene/airport';
import { Kit, lit } from '../../scene/kit';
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

export function mountScene(stage: Stage, airport: Airport, s: SpreadScenario): View<SpreadInput, SpreadResult> {
  const props = new Props(stage, airport);
  stage.fly({ eye: new Vector3(15.5, 8, 44), look: new Vector3(15.5, 5, 0), fov: 18, aspect: 3 });
  const y = (c: number) => 1.6 + c * 0.98;

  // Tiang pemancar dan penerima
  const masts = new Kit();
  for (const x of [FROM - 1.4, TO + 1.6]) {
    masts.box(2, 0.6, 2, 0x46557f, x, 0.4, Z);
    for (let i = 0; i < 8; i++) masts.box(0.6, 1, 0.6, i % 2 ? 0xf2f4fa : 0xe0685e, x, 1 + i, Z);
  }
  props.add(masts.mesh(lit));

  const unit = new BoxGeometry(1, 1, 1);
  const bar = (color: number, opacity: number) => props.add(new Mesh(unit, new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })));
  for (let c = 0; c < CHANNELS; c++) {
    const lane = bar(0x0b1430, 0.5);
    lane.position.set((FROM + TO) / 2, y(c), Z - 0.5);
    lane.scale.set(TO - FROM, 0.8, 0.05);
  }
  const jam = bar(STATUS.bad, 0.4);
  jam.scale.set(TO - FROM, 0.84, 0.3);
  const gate = bar(0xeff3fc, 1);
  gate.scale.set(0.5, 0.95, 1);
  const voice = bar(COLORS[0]!, 1);
  voice.scale.set(0.5, 0.95, 1);
  const parts = Array.from({ length: HOPS }, () => bar(COLORS[0]!, 1));

  const tx = props.tag(css(COLORS[0]!), 'Pemancar', () => new Vector3(FROM - 8.4, 5.2, Z), 178);
  const rx = props.tag(css(0xeff3fc), 'Penerima', () => new Vector3(TO + 8.4, 5.2, Z), 178);
  const foe = props.tag(css(STATUS.bad), 'Pengacau', () => new Vector3((FROM + TO) / 2, (jam.visible ? jam.position.y : 4) + 0.6, Z), 92);

  let result: SpreadResult | null = null;
  let clock = 0;
  let last = -1;
  props.frame((dt, t) => {
    if (!result) return;
    clock = (clock + dt) % LOOP;
    const speak = Math.floor(clock / STEP);
    const hear = Math.floor((clock - TRAVEL) / STEP);
    const now = result.hops[speak];
    const at = result.hops[Math.max(0, Math.min(HOPS - 1, hear))]!;
    voice.visible = !!now && now.channel !== null;
    if (voice.visible) voice.position.set(FROM - 0.3, y(now!.channel!), Z);
    gate.visible = at.listen !== null;
    if (gate.visible) gate.position.set(TO + 0.3, y(at.listen!), Z);
    jam.material.opacity = 0.3 + 0.18 * Math.abs(Math.sin(t * 9));

    parts.forEach((m, i) => {
      const hop = result!.hops[i]!;
      const x = FROM + (clock - i * STEP) * SPEED;
      const size = STEP * SPEED * 0.8;
      m.visible = hop.channel !== null && x > FROM && x - size < TO;
      if (!m.visible) return;
      const a = Math.max(FROM, x - size);
      const b = Math.min(TO, x);
      m.position.set((a + b) / 2, y(hop.channel!), Z);
      m.scale.set(Math.max(0.05, b - a), 0.62, 0.5);
      const arrived = x >= TO;
      m.material.color.set(hop.status === 'terganggu' ? STATUS.bad : arrived ? (hop.status === 'jernih' ? STATUS.good : STATUS.off) : COLORS[0]!);
    });

    const heard = Math.max(0, Math.min(HOPS, hear + 1));
    if (heard === last) return;
    last = heard;
    const text = result.received.slice(0, heard).padEnd(HOPS, ' ');
    rx.set(heard === HOPS ? (result.received.replace(/[·#]/g, '').length >= HOPS - 1 ? 'terbaca' : 'tidak terbaca') : 'mendengar', text,
      heard < HOPS ? '' : result.received.replace(/[·#]/g, '').length >= HOPS - 1 ? 'good' : 'bad');
  });

  return {
    render(r) {
      result = r;
      clock = 0;
      last = -1;
      jam.visible = r.jammed !== null;
      foe.node.classList.toggle('gone', r.jammed === null);
      if (r.jammed !== null) jam.position.set((FROM + TO) / 2, y(r.jammed), Z + 0.1);
      tx.set(r.width ? `${r.width} kanal` : 'diam', s.message);
    },
    finish() {},
    dispose: () => props.dispose(),
  };
}
