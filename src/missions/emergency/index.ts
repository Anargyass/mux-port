/** Panggilan Darurat: peta bandara menjadi papan jawaban. Terbuka setelah keenam misi selesai. */
import { Vector3 } from 'three';
import type { MissionInfo } from '../../core/mission';
import { play as sound } from '../../core/sound';
import { fireworks } from '../../scene/fireworks';
import type { Pose, Stage } from '../../scene/stage';
import { el, stars } from '../../ui/dom';
import { createCalls, grade, ROUNDS, TRAITS, type Technique } from './rules';

export interface EmergencyContext {
  stage: Stage;
  hud: HTMLElement;
  panel: HTMLElement;
  seed: number;
  missions: readonly MissionInfo[];
  /** Kamera yang memperlihatkan seluruh peta. */
  map: Pose;
  exit(): void;
  restart(): void;
  play(mission: MissionInfo): void;
}

export function startEmergency(ctx: EmergencyContext): () => void {
  const { stage, missions } = ctx;
  const calls = createCalls(ctx.seed);
  const answers: string[] = [];
  let finished = false;
  const named = (id: string) => missions.find((m) => m.id === id)!;

  const count = el('p', {});
  ctx.hud.append(el('header', { class: 'bar' },
    el('button', { class: 'back', type: 'button', onclick: () => ctx.exit() }, '← Bandara'),
    el('h1', {}, 'Panggilan Darurat'), count));
  stage.topInset = 50;

  const signs = missions.map((m) => {
    const node = el('button', { class: 'sign', type: 'button', onclick: () => (finished ? ctx.play(m) : answer(m)) },
      el('b', {}, m.letter), el('span', {}, el('strong', {}, m.code), el('small', {}, m.place)));
    return { m, node, off: stage.label(node, () => new Vector3(...m.sign)) };
  });

  function ask(): void {
    const call = calls[answers.length]!;
    stage.fly(ctx.map);
    count.textContent = `Panggilan ${answers.length + 1} dari ${ROUNDS}`;
    signs.forEach(({ node }) => { node.disabled = false; delete node.dataset.mark; });
    ctx.panel.replaceChildren(el('div', { class: 'call' },
      el('div', { role: 'status' }, el('p', { class: 'situation' }, call.text), el('p', { class: 'caption' }, 'Tekan papan teknik yang paling cocok di peta.'))));
  }

  function answer(m: MissionInfo): void {
    const call = calls[answers.length]!;
    const right = named(call.answer);
    const ok = m === right;
    answers.push(m.id);
    sound(ok ? 'clear' : 'broken');
    signs.forEach(({ m: each, node }) => {
      node.disabled = true;
      node.dataset.mark = each === right ? 'right' : each === m ? 'wrong' : 'off';
    });
    // Kamera menunjukkan tempat teknik yang benar bekerja.
    const [x, y, z] = right.sign;
    stage.fly({ eye: new Vector3(x * 0.8, y + 15, z + 38), look: new Vector3(x * 0.85, y * 0.6, z), fov: 24, aspect: 2 });

    const last = answers.length === ROUNDS;
    const next = el('button', { class: 'primary', type: 'button', onclick: last ? finish : ask }, last ? 'Lihat hasil' : 'Panggilan berikutnya');
    ctx.panel.replaceChildren(el('div', { class: 'call' },
      el('div', { role: 'status' },
        el('p', { class: 'situation' }, call.text),
        el('p', { class: 'reason', 'data-tone': ok ? 'good' : 'warn' },
          ok ? `Tepat, ${right.code}: ${call.why}` : `${TRAITS[m.id as Technique]} Yang lebih cocok ${right.code}: ${call.why}`)),
      next));
    next.focus({ preventScroll: true });
  }

  function finish(): void {
    const g = grade(calls, answers);
    finished = true;
    stage.fly(ctx.map);
    signs.forEach(({ node }) => { node.disabled = false; delete node.dataset.mark; });
    count.textContent = 'Selesai. Tekan papan untuk mengulang misinya.';
    if (g.stars === 3) { fireworks(stage); sound('landing'); }
    const again = el('button', { class: 'primary', type: 'button', onclick: () => ctx.restart() }, 'Panggilan baru');
    ctx.panel.replaceChildren(el('div', { class: 'call' },
      el('div', {},
        el('p', { class: 'situation' }, `${g.correct} dari ${ROUNDS} panggilan tepat `, stars(g.stars)),
        g.repeat.length
          ? el('div', { class: 'tray-row' }, el('span', {}, 'Perlu diulang:'),
            ...g.repeat.map((id) => el('button', { class: 'toggle', type: 'button', onclick: () => ctx.play(named(id)) }, named(id).code)))
          : el('p', {}, 'Kamu bisa membedakan teknik di semua panggilan ini.')),
      again));
    again.focus({ preventScroll: true });
  }

  ask();
  return () => {
    signs.forEach(({ off }) => off());
    stage.topInset = 0;
  };
}
