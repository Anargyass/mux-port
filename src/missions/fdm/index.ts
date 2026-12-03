import type { MissionContext } from '../../core/mission';
import { difference } from '../../core/game';
import { formatNumber } from '../../core/number';
import { record } from '../../core/progress';
import { createFeedback } from '../../core/sound';
import { fireworks } from '../../scene/fireworks';
import { el } from '../../ui/dom';
import { award, guide } from '../../ui/motion';
import { mountPanel } from './panel';
import { createScenario, evaluate, initialInput, rent, requiredBandwidth, type FdmInput, type FdmResult, type FdmScenario } from './rules';
import { mountScene } from './scene';

export function startFdm(ctx: MissionContext): () => void {
  const s = createScenario(ctx.seed);
  let input = initialInput(s);
  let timer = 0;
  const feedback = createFeedback();

  ctx.hud.append(el('header', { class: 'bar' },
    el('button', { class: 'back', type: 'button', onclick: () => ctx.exit() }, '← Bandara'),
    el('h1', {}, el('b', {}, 'A'), 'FDM'),
    el('p', {}, `Menara mengirim instruksi ke ${s.channels.length} pesawat sekaligus. Beri setiap pesawat pita frekuensinya sendiri.`)));

  const scene = mountScene(ctx.stage, ctx.airport, s);
  const panel = mountPanel(ctx.panel, s, {
    rent: (value) => update(rent(s, input, value), true),
    hint: () => update({ ...input, hintsUsed: input.hintsUsed + 1 }, false),
    move: (i, position, settled) => update({ ...input, positions: input.positions.map((p, k) => (k === i ? position : p)) }, settled),
  });

  function update(next: FdmInput, settled: boolean): void {
    input = next;
    const result = evaluate(s, input);
    panel.render(result, input);
    scene.render(result, input);
    guide(ctx.panel, input.rented === null || result.signals.some((x) => x.status === 'terpotong'), result.passed);
    if (settled && !timer) {
      const broken = input.rented !== null && result.signals.some((x) => x.status === 'rusak' || x.status === 'derau');
      feedback(result.signals.filter((x) => x.status === 'jernih').length, broken ? result.reason : '', result.passed);
    }
    if (!settled || !result.passed || timer) return;

    panel.lock();
    scene.land(result);
    const isRecord = record('fdm', { score: result.score!.total, stars: result.score!.stars });
    const show = () => {
      clearTimeout(timer);
      skip.remove();
      panel.dispose();
      if (result.score!.stars === 3) fireworks(ctx.stage);
      ctx.panel.replaceChildren(report(ctx, s, input, result, isRecord));
      ctx.panel.querySelector<HTMLElement>('.primary')?.focus({ preventScroll: true });
    };
    const skip = el('button', { class: 'primary skip', type: 'button', onclick: show }, 'Lihat skor');
    ctx.hud.querySelector('.bar')!.append(skip);
    timer = window.setTimeout(show, 3200);
  }

  update(input, false);
  return () => {
    clearTimeout(timer);
    panel.dispose();
    scene.dispose();
  };
}

function report(ctx: MissionContext, s: FdmScenario, input: FdmInput, result: FdmResult, isRecord: boolean): HTMLElement {
  const score = result.score!;
  const n = s.channels.length;
  const need = requiredBandwidth(s);
  const waste = input.rented! - need;
  const line = (name: string, value: number, max: number) => el('div', {}, el('dt', {}, name), el('dd', {}, `${value}/${max}`));
  return el('div', { class: 'report' },
    el('section', {},
      ...award(score, isRecord),
      el('dl', {},
        line('Pita hemat', score.efficiency, 50),
        line('Tanpa sewa ulang', score.calculation, 30),
        line('Tanpa petunjuk', score.independence, 20))),
    el('section', {},
      el('h2', {}, 'Hitungannya'),
      el('p', { class: 'formula' }, `${n} kanal × ${s.width}`, el('br'), `+ ${n - 1} guard band × ${s.guard}`, el('br'), `= ${need} kHz`),
      el('p', {}, waste > 0
        ? `Kamu menyewa ${formatNumber(input.rented!)} kHz, jadi ${formatNumber(waste)} kHz terbuang.`
        : 'Pita yang kamu sewa pas, tanpa sisa.')),
    el('section', {},
      el('h2', {}, 'Itulah FDM'),
      el('p', {}, 'Semua instruksi dikirim pada saat yang sama, di frekuensi yang berbeda. Yang bergantian hanya runway-nya.'),
      difference('fdm'),
      el('p', { class: 'note' }, 'Ini model belajar: di bandara nyata, pesawat bergantian memakai satu frekuensi.')),
    el('section', { class: 'actions' },
      el('button', { class: 'primary', type: 'button', onclick: () => ctx.restart() }, 'Main lagi, angka baru'),
      el('button', { type: 'button', onclick: () => ctx.exit() }, 'Kembali ke bandara')));
}
