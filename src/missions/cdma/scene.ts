/** Terminal: sinyal tiap petugas sebagai batang chip, dan jumlahnya di udara. */
import { Vector3 } from 'three';
import type { View } from '../../core/game';
import type { Airport } from '../../scene/airport';
import { Bars, COLORS, createPerson, css, cssColor, Props, STATUS } from '../../scene/props';
import type { Stage } from '../../scene/stage';
import { bitsFor, processingGain, type CdmaInput, type CdmaResult, type CdmaScenario, type UserStatus } from './rules';

const TEXT: Record<UserStatus, [string, string]> = {
  diam: ['Belum ada kode', ''], geser: ['Batas bit salah', 'bad'], bentrok: ['Kode kembar', 'bad'],
  bocor: ['Bocor', 'warn'], jernih: ['Terpisah', 'good'],
};

export function mountScene(stage: Stage, airport: Airport, s: CdmaScenario): View<CdmaInput, CdmaResult> {
  const props = new Props(stage, airport);
  const chips = processingGain(s);
  const n = s.users.length;
  const gap = 9.6;
  const centre = -10;
  const x = (i: number) => centre + (i - n / 2) * gap;
  const step = 7 / chips;
  stage.fly({ eye: new Vector3(centre + 8, 13, 39), look: new Vector3(centre, 5.6, 0), fov: 23.5, aspect: (n + 1) * gap / 15.4 });

  const lanes = s.users.map((name, i) => {
    const bars = new Bars(chips, step, COLORS[i]!, 1.15, 1.15, COLORS[i]!);
    props.add(bars.group, x(i), 6.6, 1);
    props.ground(x(i), 0.6, 9, 2.6);
    const person = props.add(createPerson(COLORS[i]!), x(i) - 0.3, 0.44, 2.7);
    const tag = props.tag(cssColor(i), name, () => new Vector3(x(i), 8.6, 1), 168);
    return { bars, person, tag };
  });
  const sum = new Bars(chips, step, STATUS.off, 0.95, n * 0.95, 0xffc72c);
  props.ground(x(n), 0.6, 10, 3);
  props.add(sum.group, x(n), 6.6, 1);
  const air = props.tag(css(0xeff3fc), 'Di udara', () => new Vector3(x(n), 6.6 + n * 0.95 + 0.7, 1), 168);

  for (let i = 0; i < n; i++) props.sign(i === n - 1 ? '=' : '+', new Vector3(x(i) + gap / 2, 5.6, 1));

  let won = -1;
  props.frame((dt, t) => {
    if (won >= 0) won += dt;
    lanes.forEach(({ bars, person }, i) => {
      bars.update(dt, t);
      // Petugas melompat kecil bergantian saat semua pesan terbaca.
      person.position.y = 0.44 + (won >= 0 ? Math.abs(Math.sin(won * 5 + i)) * 0.5 : 0);
    });
    sum.update(dt, t);
  });

  return {
    render(r, input) {
      const bits = bitsFor(s, input.attempt);
      const ready = input.length === chips;
      lanes.forEach(({ bars, tag }, i) => {
        const card = input.assign[i];
        const code = card == null ? [] : s.codes[card]!;
        // Sebelum tebakan dibuka, yang terlihat hanya kodenya. Bitnya tetap rahasia.
        bars.set(code.map((c) => c * (input.opened ? bits[i]! : 1)));
        bars.material.opacity = input.opened ? 1 : 0.6;
        bars.jitter = !ready && input.length !== null ? 0.5 : 0;
        const [text, tone] = TEXT[r.statuses[i]!];
        const shown = input.opened && r.receivers.length;
        tag.set(text, shown ? `mengirim bit ${bits[i]! > 0 ? 1 : 0}` : card == null ? '' : 'kode × bit rahasia', tone);
      });
      const any = input.assign.some((c) => c !== null);
      const bad = r.statuses.some((x) => x === 'bentrok' || x === 'geser');
      sum.set(r.sum, !any ? STATUS.off : bad ? STATUS.bad : r.statuses.includes('bocor') ? STATUS.warn : 0xeff3fc);
      sum.jitter = any && !ready ? 0.8 : 0;
      air.set('', any ? 'semua dijumlahkan' : 'belum ada sinyal');
    },
    finish() { won = 0; sum.material.tint(STATUS.good); },
    dispose: () => props.dispose(),
  };
}
