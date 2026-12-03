import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import '@fontsource/b612-mono/latin-400.css';
import '@fontsource/b612-mono/latin-700.css';
import './ui/style.css';
import './ui/mission.css';
import { Vector3 } from 'three';
import type { MissionInfo } from './core/mission';
import { best } from './core/progress';
import { newSeed } from './core/random';
import { MISSIONS } from './missions/catalog';
import { Airport } from './scene/airport';
import { Stage, type Pose } from './scene/stage';
import { showTeam, watermark } from './ui/credits';
import { el, stars } from './ui/dom';

const $ = (id: string) => document.getElementById(id)!;
const view = $('view');
const hud = $('hud');
const panel = $('console');

const HOME: Pose = { eye: new Vector3(0, 33, 62), look: new Vector3(0, 1.2, 0), fov: 31, aspect: 2.15 };

/** ?seed=123 mengulang angka yang sama, untuk menelusuri bug. */
const fixedSeed = Number(new URLSearchParams(location.search).get('seed')) || null;

let cleanup: () => void = () => {};

function screen(next: () => () => void): void {
  cleanup();
  hud.replaceChildren();
  panel.replaceChildren();
  cleanup = next();
}

const allDone = () => MISSIONS.every((m) => best(m.id));
const starCount = () => `${MISSIONS.reduce((n, m) => n + (best(m.id)?.stars ?? 0), 0)} dari ${MISSIONS.length * 3} bintang`;

function home(stage: Stage, airport: Airport, instant = false): void {
  screen(() => {
    panel.hidden = true;
    document.body.dataset.screen = 'home';
    airport.setMission(false);
    stage.fly(HOME, instant);
    const total = MISSIONS.reduce((n, m) => n + (best(m.id)?.stars ?? 0), 0);
    hud.append(
      el('header', { class: 'home-head' },
        el('h1', {}, 'MUX-PORT'),
        el('p', {}, 'Satu bandara, banyak sinyal, satu jalur. Pilih papan kuning untuk mulai bertugas.')),
      total ? el(allDone() ? 'button' : 'p', { class: 'home-stars', ...(allDone() ? { type: 'button', onclick: () => showTeam(starCount()) } : {}) },
        `${total} dari ${MISSIONS.length * 3} `, el('span', { class: 'stars' }, '★')) : '',
    );
    const offs = MISSIONS.map((m) => {
      const b = best(m.id);
      const sign = el('button', {
        class: `sign${m.start ? '' : ' soon'}`, type: 'button', disabled: !m.start,
        onclick: () => play(stage, airport, m),
      },
        el('b', {}, m.letter),
        el('span', {}, el('strong', {}, m.code), el('small', {}, m.start ? m.place : 'segera')),
        b && stars(b.stars));
      return stage.label(sign, () => new Vector3(...m.sign));
    });
    return () => offs.forEach((off) => off());
  });
}

function play(stage: Stage, airport: Airport, m: MissionInfo): void {
  screen(() => {
    panel.hidden = false;
    document.body.dataset.screen = 'mission';
    airport.setMission(true);
    const before = allDone();
    return m.start!({
      stage, airport, panel, hud, seed: fixedSeed ?? newSeed(),
      exit: () => {
        home(stage, airport);
        if (!before && allDone()) showTeam(starCount()); // layar penutup, sekali saja
      },
      restart: () => play(stage, airport, m),
    });
  });
}

try {
  const stage = new Stage($('canvas'), $('labels'));
  const airport = new Airport(stage);
  home(stage, airport, true);
  view.append(watermark());
  // Untuk penguji: tambahkan #fps di alamat untuk melihat kecepatan gambar.
  Object.assign(window, { muxport: { stage } });
  if (location.hash === '#fps') {
    const meter = el('output', { class: 'meter' });
    const gl = stage.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'GPU tidak diketahui';
    view.append(meter);
    setInterval(() => { meter.value = `${stage.fps.toFixed(0)} fps · ${stage.renderer.domElement.width}×${stage.renderer.domElement.height} · ${gpu}`; }, 500);
  }
} catch (error) {
  console.error(error);
  view.replaceChildren(el('div', { class: 'fatal' },
    el('h1', {}, 'Tampilan 3D tidak bisa dibuka'),
    el('p', {}, 'Nyalakan akselerasi hardware di setelan Chrome atau Edge, lalu buka lagi game ini.')));
}
