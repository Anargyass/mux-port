/** Slot berwarna pemiliknya lewat di runway. Pemilik yang sepi membuat slotnya lewat kosong. */
import { Vector3 } from 'three';
import type { View } from '../../core/game';
import type { Airport } from '../../scene/airport';
import { Belt, type BeltSlot } from '../../scene/belt';
import { cssColor, Props } from '../../scene/props';
import type { Stage } from '../../scene/stage';
import { HORIZON, type SyncInput, type SyncResult, type SyncScenario } from './rules';

/** Detik untuk satu satuan waktu simulasi. */
const UNIT = 1.7;
const LOOP = HORIZON * UNIT + Belt.exit + 1.5;

export function mountScene(stage: Stage, airport: Airport, s: SyncScenario): View<SyncInput, SyncResult> {
  const props = new Props(stage, airport);
  const belt = new Belt(props);
  stage.fly({ eye: new Vector3(-2, 23, 44), look: new Vector3(-2, 1, 2.4), fov: 25, aspect: 2.75 });

  const n = s.sources.length;
  const spot = (i: number) => new Vector3(-21 + i * (n === 4 ? 8 : 10.5), 0.95, 3.6);
  const spots = s.sources.map((_, i) => spot(i));
  const tags = s.sources.map((src, i) => props.tag(cssColor(i), src.name, () => new Vector3(spots[i]!.x, 4.2, -1.4), 158));

  let result: SyncResult | null = null;
  let slots: BeltSlot[] = [];
  let gap = 1;
  let clock = 0;
  let last = '';
  const pos = new Vector3();

  props.frame((dt) => {
    clock = (clock + dt) % LOOP;
    belt.begin();
    belt.slots(slots, clock, gap, (x) => spots[x.owner!]!.x);
    const shown = s.sources.map((src, i) => {
      const at = spots[i]!;
      const now = (clock - Belt.reach(at.x)) / UNIT;
      const made = Math.max(0, Math.min(src.message.length, Math.floor(now - src.start + 1e-6) + 1));
      const own = result ? result.slots.filter((x) => x.owner === i && x.letter) : [];
      const gone = own.filter((x) => x.t <= now).length;
      const queue = Math.max(0, made - gone);
      for (let q = 0; q < Math.min(3, queue); q++) belt.plane(i, pos.copy(at).setZ(at.z - q * 2.7), 0, 0.75);
      const got = own.filter((x) => x.t * UNIT + Belt.exit <= clock).map((x) => x.letter).join('');
      return { queue, sleepy: src.start > 0 && now < src.start, text: got.padEnd(src.message.length, '·') };
    });
    belt.end();
    const key = JSON.stringify(shown);
    if (key === last) return;
    last = key;
    shown.forEach((x, i) => {
      const status = result?.statuses[i];
      const tone = x.sleepy ? '' : status === 'lancar' ? 'good' : slots.length && x.queue > 1 ? 'bad' : '';
      tags[i]!.set(x.queue > 1 ? `antre ${x.queue}` : x.sleepy ? 'sedang sepi' : status === 'lancar' ? 'lancar' : '', `tiba: ${x.text}`, tone);
    });
  });

  return {
    render(r, input) {
      result = r;
      gap = input.link ? (s.rate / input.link) * UNIT : 1;
      slots = r.slots.map((x) => ({
        t: x.t * UNIT, owner: x.owner, plane: x.letter ? x.owner : null, from: spots[x.owner]!,
      }));
      clock = 0;
      last = '';
    },
    finish() {},
    dispose: () => props.dispose(),
  };
}
