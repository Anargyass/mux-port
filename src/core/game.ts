/** Alur bersama: input -> evaluate -> panel dan 3D -> laporan. Tiap misi hanya mengisi bagiannya. */
import type { Airport } from '../scene/airport';
import type { Stage } from '../scene/stage';
import { el } from '../ui/dom';
import { award, guide } from '../ui/motion';
import type { MissionContext } from './mission';
import { COMPARE } from './compare';
import { record } from './progress';
import type { Score } from './score';
import { createFeedback } from './sound';
import { fireworks } from '../scene/fireworks';

export type Tone = 'info' | 'bad' | 'warn' | 'good';

export interface Outcome {
  passed: boolean;
  /** Satu kalimat sebab untuk pemain. */
  reason: string;
  tone: Tone;
  score: Score | null;
  /** Status tiap pengguna, kalau misinya punya; dipakai untuk bunyi. */
  statuses?: readonly string[];
}

export interface View<I, R> {
  render(result: R, input: I): void;
  /** Dipanggil sekali saat lulus: panel dikunci, 3D memainkan penutup. */
  finish(result: R): void;
  dispose(): void;
}

export interface Report {
  /** Nama untuk bagian skor hasil (50 poin). */
  main: string;
  /** Nama untuk bagian skor hitungan (30 poin). */
  calc: string;
  formula: string[];
  formulaNote: string;
  text: string;
  note: string;
}

export interface Game<S, I, R extends Outcome> {
  id: string;
  letter: string;
  code: string;
  goal(s: S): string;
  createScenario(seed: number): S;
  initialInput(s: S): I;
  evaluate(s: S, input: I): R;
  panel(host: HTMLElement, s: S, set: (change: Partial<I>, settled?: boolean) => void): View<I, R>;
  scene(stage: Stage, airport: Airport, s: S): View<I, R>;
  report(s: S, input: I, result: R): Report;
  /** true kalau langkah berikutnya adalah menghitung, bukan mengatur. */
  counting(s: S, input: I, result: R): boolean;
  /** Milidetik animasi penutup sebelum laporan muncul. */
  delay?: number;
}

export const startGame = <S, I, R extends Outcome>(game: Game<S, I, R>) => (ctx: MissionContext): (() => void) => {
  const s = game.createScenario(ctx.seed);
  let input = game.initialInput(s);
  let timer = 0;
  const feedback = createFeedback();

  ctx.hud.append(el('header', { class: 'bar' },
    el('button', { class: 'back', type: 'button', onclick: () => ctx.exit() }, '← Bandara'),
    el('h1', {}, el('b', {}, game.letter), game.code),
    el('p', {}, game.goal(s))));
  ctx.stage.topInset = 50;

  const scene = game.scene(ctx.stage, ctx.airport, s);
  const panel = game.panel(ctx.panel, s, (change, settled = true) => update({ ...input, ...change }, settled));
  let panelAlive = true;
  const closePanel = () => { if (panelAlive) panel.dispose(); panelAlive = false; };

  function update(next: I, settled: boolean): void {
    if (timer) return;
    input = next;
    const result = game.evaluate(s, input);
    panel.render(result, input);
    scene.render(result, input);
    guide(ctx.panel, game.counting(s, input, result), result.passed);
    if (settled) feedback(result.statuses?.filter((x) => x === 'jernih' || x === 'lancar').length ?? 0, result.tone === 'bad' ? result.reason : '', result.passed);
    if (!settled || !result.passed) return;

    panel.finish(result);
    scene.finish(result);
    const isRecord = record(game.id, { score: result.score!.total, stars: result.score!.stars });
    const show = () => {
      clearTimeout(timer);
      skip.remove();
      closePanel();
      if (result.score!.stars === 3) fireworks(ctx.stage);
      ctx.panel.replaceChildren(reportCard(ctx, game.id, game.code, result.score!, game.report(s, input, result), isRecord));
      ctx.panel.querySelector<HTMLElement>('.primary')?.focus({ preventScroll: true });
    };
    const skip = el('button', { class: 'primary skip', type: 'button', onclick: show }, 'Lihat skor');
    ctx.hud.querySelector('.bar')!.append(skip);
    timer = window.setTimeout(show, game.delay ?? 3200);
  }

  update(input, false);
  return () => {
    clearTimeout(timer);
    closePanel();
    scene.dispose();
    ctx.stage.topInset = 0;
  };
};

/** Pembeda dengan teknik yang paling sering tertukar. */
export const difference = (id: string): HTMLElement =>
  el('p', { class: 'diff' }, el('b', {}, `Bedanya dengan ${COMPARE[id]!.other}: `), COMPARE[id]!.text);

function reportCard(ctx: MissionContext, id: string, code: string, score: Score, r: Report, isRecord: boolean): HTMLElement {
  const line = (name: string, value: number, max: number) => el('div', {}, el('dt', {}, name), el('dd', {}, `${value}/${max}`));
  return el('div', { class: 'report' },
    el('section', {},
      ...award(score, isRecord),
      el('dl', {}, line(r.main, score.main, 50), line(r.calc, score.calculation, 30), line('Tanpa petunjuk', score.independence, 20))),
    el('section', {},
      el('h2', {}, 'Hitungannya'),
      el('p', { class: 'formula' }, ...r.formula.flatMap((t, i) => (i ? [el('br'), t] : [t]))),
      el('p', {}, r.formulaNote)),
    el('section', {},
      el('h2', {}, `Itulah ${code}`),
      el('p', {}, r.text),
      difference(id),
      el('p', { class: 'note' }, r.note)),
    el('section', { class: 'actions' },
      el('button', { class: 'primary', type: 'button', onclick: () => ctx.restart() }, 'Main lagi, angka baru'),
      el('button', { type: 'button', onclick: () => ctx.exit() }, 'Kembali ke bandara')));
}
