import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import '@fontsource/b612-mono/latin-400.css';
import '@fontsource/b612-mono/latin-700.css';
import './ui/style.css';
import './ui/mission.css';
import { Vector3 } from 'three';
import type { MissionInfo } from './core/mission';
import { best, clearProgress } from './core/progress';
import { newSeed } from './core/random';
import { MISSIONS } from './missions/catalog';
import { startEmergency } from './missions/emergency';
import { Airport } from './scene/airport';
import { Stage, type Pose } from './scene/stage';
import { confirmReset, showTeam, watermark } from './ui/credits';
import { el, stars } from './ui/dom';

const $ = (id: string) => document.getElementById(id)!;
const view = $('view');
const hud = $('hud');
const panel = $('console');

const HOME: Pose = { eye: new Vector3(0, 33, 62), look: new Vector3(0, 1.2, 0), fov: 31, aspect: 2.15 };

/** Pembuka: kamera naik dari ujung runway. Papan sudah bisa ditekan sejak awal. */
const INTRO: Pose = { eye: new Vector3(-37, 5, 27), look: new Vector3(4, 5.5, -2), fov: 31, aspect: 1.8 };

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
    if (instant) stage.fly(INTRO, true);
    stage.fly(HOME, false, instant ? 1.15 : 0.45);
    airport.setHour(MISSIONS.filter((m) => best(m.id)).length / MISSIONS.length);
    const total = MISSIONS.reduce((n, m) => n + (best(m.id)?.stars ?? 0), 0);
    hud.append(
      el('header', { class: 'home-head' },
        el('h1', {}, 'MUX-PORT'),
        el('p', {}, 'Satu bandara, banyak sinyal, satu jalur. Pilih papan kuning untuk mulai bertugas.'),
        allDone() && el('button', { class: 'primary', type: 'button', onclick: () => emergency(stage, airport) }, 'Jawab Panggilan Darurat')),
      total ? el('div', { class: 'home-side' }, el(allDone() ? 'button' : 'p', { class: 'home-stars', ...(allDone() ? { type: 'button', onclick: () => showTeam(starCount()) } : {}) },
        `${total} dari ${MISSIONS.length * 3} `, el('span', { class: 'stars' }, '★')),
        el('button', { class: 'link', type: 'button', onclick: () => confirmReset(() => { clearProgress(); home(stage, airport); }) }, 'Mulai dari awal')) : '',
    );
    const offs = MISSIONS.map((m, i) => {
      const glow = () => airport.highlight(m.sign);
      const dim = () => airport.highlight(null);
      const b = best(m.id);
      const sign = el('button', {
        class: `sign${m.start ? '' : ' soon'}`, type: 'button', disabled: !m.start,
        style: `--i:${i}`, onclick: () => play(stage, airport, m),
        onpointerenter: glow, onpointerleave: dim, onfocus: glow, onblur: dim,
      },
        el('b', {}, m.letter),
        el('span', {}, el('strong', {}, m.code), el('small', {}, m.start ? m.place : 'segera')),
        b && stars(b.stars));
      return stage.label(sign, () => new Vector3(...m.sign));
    });
    // Menekan laut atau tombol apa pun menyudahi pembuka.
    const hurry = () => stage.fly(HOME, false, 0.3);
    if (instant) ['pointerdown', 'keydown'].forEach((e) => addEventListener(e, hurry, { once: true }));
    return () => {
      ['pointerdown', 'keydown'].forEach((e) => removeEventListener(e, hurry));
      airport.highlight(null);
      offs.forEach((off) => off());
    };
  });
}

function emergency(stage: Stage, airport: Airport): void {
  screen(() => {
    panel.hidden = false;
    document.body.dataset.screen = 'emergency';
    airport.setMission(false, false); // kamera mendekat, jadi camar dan spanduk bisa menutupi bangunan
    return startEmergency({
      stage, hud, panel, missions: MISSIONS, map: HOME, seed: fixedSeed ?? newSeed(),
      exit: () => home(stage, airport),
      restart: () => emergency(stage, airport),
      play: (m) => play(stage, airport, m),
    });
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
