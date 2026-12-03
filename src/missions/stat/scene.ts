/** Slot abu-abu tidak dipesan siapa pun. Pesawat yang belum dapat slot menunggu di kotak buffer. */
import { BoxGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { View } from '../../core/game';
import type { Airport } from '../../scene/airport';
import { Belt, type BeltSlot } from '../../scene/belt';
import { css, cssColor, Props, STATUS } from '../../scene/props';
import type { Stage } from '../../scene/stage';
import { FRAMES, type StatInput, type StatResult, type StatScenario } from './rules';

/** Detik per frame. */
const UNIT = 2.4;
const PICK = -2;
const DELAY = Belt.reach(PICK);
const LOOP = FRAMES * UNIT + Belt.exit + 1.5;

interface Packet { owner: number; frame: number; board: number; lost: number; spots: Vector3[] }

export function mountScene(stage: Stage, airport: Airport, s: StatScenario): View<StatInput, StatResult> {
  const props = new Props(stage, airport);
  const belt = new Belt(props);
  stage.fly({ eye: new Vector3(-2, 23, 44), look: new Vector3(-2, 1, 2.4), fov: 25, aspect: 2.75 });

  const gate = s.names.map((_, i) => new Vector3(-21 + i * 6, 0.95, -0.4));
  const parking = (i: number) => new Vector3(-5 - i * 5.4, 0.95, 4.2);
  const box = new BoxGeometry(4.6, 0.05, 2.6);
  const boxes = Array.from({ length: s.buffer }, (_, i) =>
    props.add(new Mesh(box, new MeshBasicMaterial({ color: 0xffc72c, transparent: true, opacity: 0.45 })), parking(i).x, 0.47, 4.2));
  const tags = s.names.map((name, i) => props.tag(cssColor(i), name, () => new Vector3(gate[i]!.x, 3.6, -1.6), 112));
  const buffer = props.tag(css(0xffc72c), 'Buffer', () => new Vector3(6.5, 2.2, 3.6), 130);
  const target = props.tag(css(0xeff3fc), 'Penerima', () => new Vector3(21, 6.4, 6), 170);

  let packets: Packet[] = [];
  let slots: BeltSlot[] = [];
  let gap = 1;
  let clock = 0;
  let last = '';

  props.frame((dt) => {
    clock = (clock + dt) % LOOP;
    const now = clock - DELAY;
    belt.begin();
    belt.slots(slots, clock, gap, () => PICK);
    let waiting = 0;
    let lost = 0;
    const active = new Set<number>();
    for (const p of packets) {
      const age = now - p.frame * UNIT;
      if (age < -0.4 || now >= p.board) continue;
      const gone = now - p.lost;
      if (gone >= 0) {
        lost++;
        if (gone < 0.9) belt.plane(p.owner, p.spots[0]!, gone * 9, 0.75 * (1 - gone / 0.9));
        continue;
      }
      const step = Math.min(p.spots.length - 1, Math.max(0, Math.floor(age / UNIT)));
      if (step > 0) waiting++;
      else active.add(p.owner);
      const back = p.spots[Math.max(0, step - 1)]!;
      const k = Math.min(1, (age - step * UNIT) / 0.5);
      belt.plane(p.owner, step ? back.clone().lerp(p.spots[step]!, k) : p.spots[0]!, 0, 0.75);
    }
    belt.end();
    boxes.forEach((b, i) => b.material.color.set(waiting > i ? (waiting >= s.buffer ? STATUS.bad : STATUS.warn) : 0xffc72c));

    const arrived = slots.filter((x) => x.plane !== null && x.t + Belt.exit <= clock).map((x) => s.names[x.plane!]![0]).join('');
    const key = `${waiting}|${lost}|${[...active].join()}|${arrived}`;
    if (key === last) return;
    last = key;
    tags.forEach((t, i) => t.set(active.has(i) ? 'mengirim' : 'sepi'));
    buffer.set(`${waiting}/${s.buffer}`, lost ? `hilang: ${lost}` : '', lost ? 'bad' : waiting ? 'warn' : '');
    target.set('baca alamat', arrived.slice(-18) || '·');
  });

  return {
    render(r, input) {
      gap = UNIT / input.slots;
      packets = [];
      slots = [];
      let queue: Packet[] = [];
      r.frames.forEach((f, i) => {
        queue.push(...f.arrivals.map((owner) => ({ owner, frame: i, board: Infinity, lost: Infinity, spots: [gate[owner]!] })));
        packets.push(...queue.filter((p) => p.frame === i));
        f.sent.forEach((owner, j) => {
          const p = owner === null ? null : queue.shift()!;
          const t = i * UNIT + j * gap;
          if (p) p.board = t;
          slots.push({ t, owner: null, plane: owner, from: p ? p.spots[p.spots.length - 1]! : null, address: true });
        });
        queue.slice(s.buffer).forEach((p) => { p.lost = (i + 1) * UNIT; });
        queue = queue.slice(0, s.buffer);
        queue.forEach((p, k) => p.spots.push(parking(k)));
      });
      clock = 0;
      last = '';
    },
    finish() {},
    dispose: () => props.dispose(),
  };
}
